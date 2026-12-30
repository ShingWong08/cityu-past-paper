/**
 * The site on your own computer, where each year opens the library's list in your own
 * browser. You sign in and download there yourself; this program never contacts the library.
 * It only renames the papers that arrive in your downloads folder, e.g. MA1200-2425A.pdf to
 * "MA1200 2024-2025 Semester A Exam Question.pdf".
 *
 * Run it with Deno (deno task start) or with Node.js 22 or newer (node local.mjs), and stop
 * it with Ctrl+C.
 */

import { spawn } from "node:child_process";
import { existsSync, readFileSync, watch } from "node:fs";
import { open, readdir, readFile, rename } from "node:fs/promises";
import { createServer } from "node:http";
import { homedir, hostname, networkInterfaces } from "node:os";
import { join } from "node:path";

// Accept devices on the local network.
const HOST = "0.0.0.0";
// Standard HTTP port so local devices can omit the port number.
const PORT = 80;
const LOCAL_ORIGIN = "http://127.0.0.1";
// The page as GitHub Pages has it, and what only this program adds to it.
const FOLDERS = ["page", "local"];
// The files in them, and nothing in another folder.
const FILE_PATTERN = /^\/([\w-]+\.(html|css|js|jpg))$/;
const TYPES = {
  html: "text/html; charset=utf-8",
  css: "text/css; charset=utf-8",
  js: "text/javascript; charset=utf-8",
  jpg: "image/jpeg",
};
// Where the browser saves papers; set DOWNLOADS when it is another folder.
const DOWNLOADS = process.env.DOWNLOADS ?? join(homedir(), "Downloads");
// The library's name for a paper, e.g. MA1200-2425A.pdf, CM1341_N-9899A.pdf (one of two in a
// term) or AC4270-96S.pdf (summer 1996). A browser adds (1) when there is one already.
// Groups: the course, the part after it, the year and the term.
const PAPER_PATTERN =
  /^([A-Z]+\d[A-Z0-9]*)(_\w+)?-(\d{4}|\d{2})([A-Z]{1,2})(?: ?\(\d+\))?\.pdf$/i;
const TERM_NAMES = {
  A: "Semester A",
  B: "Semester B",
  S: "Summer Term",
  // A paper for a course that runs the whole year.
  AB: "Semester A and B",
};
// Said in the library's name when a paper is not an ordinary one, the questions of an exam.
const MIDTERM_PATTERN = /mid-?_?term/i;
const ANSWER_PATTERN = /answer|solution|marking/i;
// A paper that has been renamed. Groups: the course and its academic year.
const RENAMED_PATTERN = /^([A-Z]+\d[A-Z0-9]*) (\d{4}-\d{4}) .+\.pdf$/;
// The browser finishes a file in several steps, so they are taken together.
const SETTLE_MS = 500;
// A virus scanner or a PDF reader may hold on to a file, so it is tried again later.
const RETRY_MS = 5000;
// The program that opens an address in the default browser.
const OPENERS = { win32: "explorer", darwin: "open", linux: "xdg-open" };

// Every course with papers, to tell the library's files from others with a similar name.
const catalogue = readFileSync(join(import.meta.dirname, "page", "catalogue.js"), "utf8");
const courses = new Set(catalogue.match(/\b[A-Z]+\d[A-Z0-9]*\b/g));
// The next look at the downloads folder, when one is due.
let nextLook = null;

/**
 * Strip the IPv4-mapped IPv6 prefix so IPv4 checks work consistently.
 *
 * Parameters:
 *     Mandatory:
 *         - address (string): Raw remote address from the socket.
 * Returns:
 *     string: Normalized IP string.
 */
function normalizeAddress(address) {
  return address.trim().replace(/^::ffff:/i, "");
}

/**
 * Check whether an address is loopback (this computer).
 *
 * Parameters:
 *     Mandatory:
 *         - address (string): Normalized IP string.
 * Returns:
 *     boolean: True for 127.0.0.0/8 or ::1.
 */
function isLoopbackAddress(address) {
  return address === "::1" || /^127\./.test(address);
}

/**
 * Check whether an address belongs to loopback, private LAN, or link-local ranges.
 *
 * Parameters:
 *     Mandatory:
 *         - address (string): Normalized IP string.
 * Returns:
 *     boolean: True if allowed to access the local server.
 */
function isLocalNetworkAddress(address) {
  if (isLoopbackAddress(address)) {
    return true;
  }

  return (
    /^10\./.test(address) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(address) ||
    /^192\.168\./.test(address) ||
    /^169\.254\./.test(address) ||
    /^f[cd][0-9a-f]{2}:/i.test(address) ||
    /^fe[89ab][0-9a-f]:/i.test(address)
  );
}

/**
 * List reachable IPv4 addresses on this computer's local network interfaces.
 *
 * Returns:
 *     string[]: Non-internal, non-link-local IPv4 addresses.
 */
function listLanAddresses() {
  const found = [];
  for (const eachGroup of Object.values(networkInterfaces())) {
    for (const eachEntry of eachGroup ?? []) {
      const isReachableIpv4 =
        eachEntry.family === "IPv4" &&
        !eachEntry.internal &&
        !eachEntry.address.startsWith("169.254.");
      if (isReachableIpv4) {
        found.push(eachEntry.address);
      }
    }
  }

  return [...new Set(found)];
}

/**
 * Validate the Host header against loopback, local hostname, and current interface IPs.
 *
 * Parameters:
 *     Mandatory:
 *         - hostHeader (string | undefined): Incoming HTTP Host header.
 * Returns:
 *     URL | null: Parsed URL on port 80 if allowed, else null.
 */
function parseAllowedHost(hostHeader) {
  if (!hostHeader) {
    return null;
  }

  const parsed = URL.parse(`http://${hostHeader}`);
  if (parsed === null || parsed.port !== "") {
    return null;
  }
  const allowed = new Set(["localhost", "127.0.0.1", "::1"]);
  const machineName = hostname().toLowerCase();
  if (machineName) {
    allowed.add(machineName);
    allowed.add(`${machineName}.local`);
  }
  for (const eachGroup of Object.values(networkInterfaces())) {
    for (const eachEntry of eachGroup ?? []) {
      if (!eachEntry.internal) {
        allowed.add(eachEntry.address.toLowerCase());
      }
    }
  }
  const cleanHost = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!allowed.has(cleanHost)) {
    return null;
  }

  return parsed;
}

/**
 * Answer one request of the page.
 *
 * Parameters:
 *     Mandatory:
 *         - request (IncomingMessage): From the browser.
 * Returns:
 *     Promise<Response>: A file of the page, or which papers are in the downloads folder.
 */
async function answer({ method, url, headers, socket }) {
  const clientAddress = normalizeAddress(socket?.remoteAddress ?? "");
  if (!isLocalNetworkAddress(clientAddress)) {
    return new Response("Forbidden", { status: 403 });
  }
  // Another site can send requests to this computer, or point its own name at it.
  const parsedHost = parseAllowedHost(headers.host);
  let origin = null;
  if (headers.origin) {
    origin = URL.parse(headers.origin);
  }
  const originOk =
    headers.origin === undefined ||
    (origin !== null && origin.protocol === "http:" && origin.host === parsedHost?.host);
  const site = headers["sec-fetch-site"] ?? "same-origin";
  if (parsedHost === null || !originOk || (site !== "same-origin" && site !== "none")) {
    return new Response("Forbidden", { status: 403 });
  }

  const { pathname } = new URL(url, LOCAL_ORIGIN);
  if (method !== "GET") {
    return new Response("Not found", { status: 404 });
  }
  if (pathname === "/downloads") {
    if (!isLoopbackAddress(clientAddress)) {
      // The folder is on this computer, and another device downloads to its own.
      return new Response("Files are renamed only on the computer running this server.", {
        status: 403,
      });
    }
    return Response.json({ folder: DOWNLOADS, papers: await listPapers() });
  }

  const filePath = pathname.replace(/^\/$/, "/index.html");
  const [, name, extension] = FILE_PATTERN.exec(filePath) ?? [];
  const path = findFile(name ?? "");
  if (path === null) {
    return new Response("Not found", { status: 404 });
  }
  let body = await readFile(path);
  if (name === "search.html") {
    body = await addLocalPart(body.toString());
  }

  return new Response(body, {
    headers: { "Content-Type": TYPES[extension], "Cache-Control": "no-store" },
  });
}

/**
 * Find a file of the site.
 *
 * Parameters:
 *     Mandatory:
 *         - name (string): e.g. "app.js"; "" for none.
 * Returns:
 *     string | null: Its path; null when there is no such file.
 */
function findFile(name) {
  for (const eachFolder of FOLDERS) {
    const path = join(import.meta.dirname, eachFolder, name);
    if (name !== "" && existsSync(path)) {
      return path;
    }
  }

  return null;
}

/**
 * Add to the finder what only this program offers, in the places marked for it.
 *
 * Parameters:
 *     Mandatory:
 *         - page (string): page/search.html.
 * Returns:
 *     Promise<string>: The page with local/panel.html and local/papers.js.
 */
async function addLocalPart(page) {
  const panel = await readFile(findFile("panel.html"), "utf8");

  return page
    .replace(/<!-- local: panel -->[\s\S]*<!-- \/local: panel -->/, () => panel)
    .replace("<!-- local: script -->", () => '<script src="papers.js" defer></script>');
}

/**
 * List the renamed papers that are in the downloads folder.
 *
 * Returns:
 *     Promise<string[]>: Course and year of each, e.g. ["MA1200 2024-2025"]; empty when there
 *     is no such folder.
 */
async function listPapers() {
  if (!existsSync(DOWNLOADS)) {
    return [];
  }
  const found = new Set();
  for (const eachFile of await readdir(DOWNLOADS)) {
    const [, course, year] = RENAMED_PATTERN.exec(eachFile) ?? [];
    if (course !== undefined) {
      found.add(`${course} ${year}`);
    }
  }

  return [...found];
}

/**
 * Turn the year in the library's name for a paper into a full one.
 *
 * Parameters:
 *     Mandatory:
 *         - digits (string): e.g. "2425" or "96".
 * Returns:
 *     string | null: e.g. "2024-2025" or "1996"; null when it is no academic year.
 */
function readYear(digits) {
  const first = Number(digits.slice(0, 2));
  let century = 2000;
  if (first >= 90) {
    century = 1900;
  }
  const start = century + first;
  if (digits.length === 2) {
    return String(start);
  }
  if (Number(digits.slice(2)) !== (start + 1) % 100) {
    return null;
  }

  return `${start}-${start + 1}`;
}

/**
 * Work out the full name of a paper from the library's.
 *
 * Parameters:
 *     Mandatory:
 *         - file (string): e.g. "LW2903-2526A.pdf".
 * Returns:
 *     string | null: e.g. "LW2903 2025-2026 Semester A Exam Question.pdf"; null when it is
 *     not one of the library's papers. The library's own name follows when there are two
 *     papers in a term, or the term is not known.
 */
function namePaper(file) {
  const [, code, part = "", digits, letters] = PAPER_PATTERN.exec(file) ?? [];
  if (code === undefined || !courses.has(code.toUpperCase())) {
    return null;
  }
  const year = readYear(digits);
  if (year === null) {
    return null;
  }

  const term = TERM_NAMES[letters.toUpperCase()];
  const words = [code.toUpperCase(), year];
  if (term !== undefined) {
    words.push(term);
  }
  if (MIDTERM_PATTERN.test(part)) {
    words.push("Midterm");
  } else {
    words.push("Exam");
  }
  if (ANSWER_PATTERN.test(part)) {
    words.push("Answer");
  } else {
    words.push("Question");
  }
  if (term === undefined || part !== "") {
    words.push(`(${code}${part}-${digits}${letters})`);
  }

  return `${words.join(" ")}.pdf`;
}

/**
 * Whether a file is a PDF that the browser has begun to fill: some browsers put an empty
 * file there first.
 *
 * Parameters:
 *     Mandatory:
 *         - path (string): The file.
 * Returns:
 *     Promise<boolean>: True when it starts as a PDF does.
 */
async function isPDF(path) {
  const file = await open(path);
  try {
    const { buffer } = await file.read(Buffer.alloc(4), 0, 4, 0);
    return buffer.toString("latin1") === "%PDF";
  } finally {
    await file.close();
  }
}

/**
 * Give the library's papers in the downloads folder their full names. A file is left as it
 * is when there is one with that name already.
 */
async function renamePapers() {
  for (const eachFile of await readdir(DOWNLOADS)) {
    const name = namePaper(eachFile);
    if (name === null || existsSync(join(DOWNLOADS, name))) {
      continue;
    }
    const path = join(DOWNLOADS, eachFile);
    try {
      // Firefox keeps what it has so far in a .part file until it is done.
      if (existsSync(`${path}.part`) || !(await isPDF(path))) {
        continue;
      }
      await rename(path, join(DOWNLOADS, name));
      console.log(`Renamed ${eachFile} to ${name}`);
    } catch (error) {
      console.error(`Could not rename ${eachFile} yet: ${error.message}`);
      lookLater(RETRY_MS);
    }
  }
}

/**
 * Look at the downloads folder after a while, once for all that happens until then.
 *
 * Parameters:
 *     Mandatory:
 *         - delay (number): In milliseconds.
 */
function lookLater(delay) {
  clearTimeout(nextLook);
  nextLook = setTimeout(() => {
    renamePapers().catch((error) => console.error(error.message));
  }, delay);
}

const server = createServer(async (request, reply) => {
  let response;
  try {
    response = await answer(request);
  } catch (error) {
    console.error(error);
    response = new Response("Something went wrong on this computer.", { status: 500 });
  }
  const body = Buffer.from(await response.arrayBuffer());
  reply.writeHead(response.status, Object.fromEntries(response.headers));
  reply.end(body);
});
server.once("error", (error) => {
  if (error.code === "EADDRINUSE") {
    console.error(
      `Port ${PORT} is already in use. Past Papers may already be running at http://localhost/.`,
    );
    process.exit(1);
  }
  if (error.code === "EACCES") {
    console.error(
      `Permission denied for port ${PORT}. Run this terminal as Administrator (Windows) or with sudo (macOS/Linux).`,
    );
    process.exit(1);
  }
  throw error;
});
server.listen(PORT, HOST, () => {
  console.log(`Past Papers is running on port ${PORT}:`);
  console.log("  This computer: http://localhost/");
  for (const ip of listLanAddresses()) {
    console.log(`  Local network: http://${ip}/`);
  }
  if (existsSync(DOWNLOADS)) {
    console.log(`Papers you save in ${DOWNLOADS} get their full names.`);
    watch(DOWNLOADS, () => lookLater(SETTLE_MS));
    lookLater(0);
  } else {
    console.log(`There is no folder ${DOWNLOADS}, so nothing is renamed. Set DOWNLOADS.`);
  }
  console.log("Press Ctrl+C to stop it.");
  if (process.env.NO_OPEN) {
    return;
  }
  const opener = spawn(OPENERS[process.platform] ?? "xdg-open", [`${LOCAL_ORIGIN}/`], {
    stdio: "ignore",
  });
  // No browser, as on a server: the address above still works.
  opener.once("error", (error) => {
    console.error(`Could not open a browser: ${error.message}`);
  });
});
