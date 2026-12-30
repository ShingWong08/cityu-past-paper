/**
 * The site on your own computer, where it can also download: a browser lets no page read the
 * library's papers itself, so this program fetches them. To sign in it opens CityU's own
 * page in a separate browser window and takes the library's cookie from there; the password
 * stays in that window.
 *
 * Run it with Deno (deno task start) or with Node.js 22 or newer (node local.mjs), and stop
 * it with Ctrl+C.
 */

import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { hostname, networkInterfaces, tmpdir } from "node:os";
import { join } from "node:path";

// Accept devices on the local network.
const HOST = "0.0.0.0";
// Standard HTTP port so local devices can omit the port number.
const PORT = 80;
const LOCAL_ORIGIN = "http://127.0.0.1";
// The page as GitHub Pages has it, and what only this program adds to it.
const FOLDERS = ["page", "local"];
const SCRIPTS = ["zip.js", "library.js", "download.js"];
// The files in them, and nothing in another folder.
const FILE_PATTERN = /^\/([\w-]+\.(html|css|js|jpg))$/;
const TYPES = {
  html: "text/html; charset=utf-8",
  css: "text/css; charset=utf-8",
  js: "text/javascript; charset=utf-8",
  jpg: "image/jpeg",
};
// CityU's own sign-in, which then shows one of the library's lists.
const SIGN_IN_URL =
  "https://ezproxy.cityu.edu.hk/login?url=" +
  "http://lbdata.cityu.edu.hk/exam_paper/2024-2025/MA/index.html";
// The library through EZproxy, which redirects to its sign-in without a good cookie.
const LIBRARY_HOST = "lbdata.cityu.edu.hk.ezproxy.cityu.edu.hk";
const LIBRARY = `http://${LIBRARY_HOST}`;
// The only addresses fetched: lists and papers, e.g. /exam_paper/2024-2025/MA/index.html.
const PATH_PATTERN = /^\/exam_paper\/\d{4}-\d{4}\/\w+\/[^/]+\.(?:html|pdf)$/i;
// One cookie value, so nothing else can be put in the header.
const COOKIE_PATTERN = /^[^\s;,"]+$/;
// A scanned paper can be several MB.
const TIMEOUT_MS = 60_000;
// Time enough to look for a phone and approve the sign-in on it.
const SIGN_IN_MS = 10 * 60_000;
// Browsers that can be asked for a cookie, where each system installs them.
const { ProgramFiles, LOCALAPPDATA, "ProgramFiles(x86)": ProgramFilesX86 } = process.env;
const BROWSERS = {
  win32: [
    `${ProgramFiles}\\Google\\Chrome\\Application\\chrome.exe`,
    `${ProgramFilesX86}\\Google\\Chrome\\Application\\chrome.exe`,
    `${LOCALAPPDATA}\\Google\\Chrome\\Application\\chrome.exe`,
    `${ProgramFilesX86}\\Microsoft\\Edge\\Application\\msedge.exe`,
    `${ProgramFiles}\\Microsoft\\Edge\\Application\\msedge.exe`,
  ],
  darwin: [
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
  ],
  linux: [
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/microsoft-edge",
    "/usr/bin/brave-browser",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ],
};
// The program that opens an address in the default browser.
const OPENERS = { win32: "explorer", darwin: "open", linux: "xdg-open" };

// The sign-in window that is open: a second click waits for the same one.
let signingIn = null;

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
 *     Promise<Response>: A file of the page, a list or paper, or the cookie of a sign-in.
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
  if (method === "POST" && pathname === "/sign-in") {
    if (!isLoopbackAddress(clientAddress)) {
      return Response.json(
        {
          error:
            "Sign in at CityU is only available on the computer running this server. Paste your library cookie instead.",
        },
        { status: 403 },
      );
    }
    signingIn ??= signIn().finally(() => {
      signingIn = null;
    });
    try {
      return Response.json({ cookie: await signingIn });
    } catch (error) {
      return Response.json({ error: error.message }, { status: 502 });
    }
  }
  if (method !== "GET") {
    return new Response("Not found", { status: 404 });
  }
  if (pathname.startsWith("/exam_paper/")) {
    return await fetchFromLibrary(pathname, headers["x-library-cookie"] ?? "");
  }

  const filePath = pathname.replace(/^\/$/, "/index.html");
  const [, name, extension] = FILE_PATTERN.exec(filePath) ?? [];
  const path = findFile(name ?? "");
  if (path === null) {
    return new Response("Not found", { status: 404 });
  }
  let body = await readFile(path);
  if (name === "search.html") {
    body = await addDownload(body.toString());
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
 * Add signing in and downloading to the finder, in the places marked for them.
 *
 * Parameters:
 *     Mandatory:
 *         - page (string): page/search.html.
 * Returns:
 *     Promise<string>: The page with the parts and scripts of the folder local.
 */
async function addDownload(page) {
  const signInPart = await readFile(findFile("sign-in.html"), "utf8");
  const barPart = await readFile(findFile("bar.html"), "utf8");
  let scripts = "";
  for (const eachScript of SCRIPTS) {
    scripts += `<script src="${eachScript}" defer></script>`;
  }

  return page
    .replace(/<!-- local: sign-in -->[\s\S]*<!-- \/local: sign-in -->/, () => signInPart)
    .replace("<!-- local: bar -->", () => barPart)
    .replace("<!-- local: scripts -->", () => scripts);
}

/**
 * Fetch a list or paper from the library with the user's cookie.
 *
 * Parameters:
 *     Mandatory:
 *         - path (string): e.g. "/exam_paper/2024-2025/MA/index.html".
 *         - cookie (string): The value of ezproxy.
 * Returns:
 *     Promise<Response>: The list or paper; else 400 a bad request, 401 the library wants a
 *     new sign-in, 502 the library failed, each with a message for the user.
 */
async function fetchFromLibrary(path, cookie) {
  if (!PATH_PATTERN.test(path)) {
    return new Response("Not a list or paper of the library.", { status: 400 });
  }
  if (!COOKIE_PATTERN.test(cookie)) {
    return new Response("Not a library cookie.", { status: 400 });
  }

  let response;
  try {
    response = await fetch(LIBRARY + path, {
      headers: { Cookie: `ezproxy=${cookie}` },
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    return new Response(`The library could not be reached: ${error.message}`, { status: 502 });
  }
  if (response.status >= 300 && response.status < 400) {
    return new Response("The library wants a new sign-in.", { status: 401 });
  }
  if (!response.ok) {
    return new Response(`The library answered HTTP ${response.status}.`, { status: 502 });
  }

  const type = response.headers.get("Content-Type") ?? "application/octet-stream";
  return new Response(response.body, {
    headers: {
      "Content-Type": type,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

/**
 * Open CityU's sign-in in a browser window of its own, and wait until the library lets the
 * user in. The window has a fresh profile, which is deleted afterwards.
 *
 * Returns:
 *     Promise<string>: The library's cookie, the value of ezproxy.
 * Raises:
 *     Error: There is no browser for it, the window was closed, or it took too long.
 */
async function signIn() {
  const browser = (BROWSERS[process.platform] ?? []).find((path) => existsSync(path));
  if (browser === undefined) {
    throw new Error("This needs Chrome or Edge. Install one, or paste the cookie instead.");
  }

  const profile = await mkdtemp(join(tmpdir(), "past-papers-"));
  const window = spawn(
    browser,
    [
      `--user-data-dir=${profile}`,
      "--remote-debugging-port=0",
      "--no-first-run",
      "--no-default-browser-check",
      "--new-window",
      SIGN_IN_URL,
    ],
    { stdio: ["ignore", "ignore", "pipe"] },
  );
  const closed = new Promise((resolve) => window.once("close", resolve));
  try {
    return await waitForCookie(window);
  } finally {
    window.kill();
    await closed;
    // The browser's last processes may hold on to a file for a moment.
    await rm(profile, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
  }
}

/**
 * Wait until a browser window reaches the library, and read its cookie.
 *
 * Parameters:
 *     Mandatory:
 *         - window (ChildProcess): The browser, started for remote debugging.
 * Returns:
 *     Promise<string>: The value of ezproxy.
 * Raises:
 *     Error: The window was closed, or it took too long.
 */
function waitForCookie(window) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error("The sign-in took too long. Try again.")),
      SIGN_IN_MS,
    );
    window.once("error", reject);
    window.once("close", () => {
      clearTimeout(timer);
      reject(new Error("The sign-in window was closed."));
    });

    let output = "";
    window.stderr.on("data", function findAddress(data) {
      // The browser says once where it can be asked.
      output += data;
      const [, address] = /DevTools listening on (ws:\S+)/.exec(output) ?? [];
      if (address === undefined) {
        return;
      }
      window.stderr.off("data", findAddress);
      window.stderr.resume();
      const socket = new WebSocket(address);
      const send = (id, method, params) => socket.send(JSON.stringify({ id, method, params }));
      socket.onopen = () => send(1, "Target.setDiscoverTargets", { discover: true });
      socket.onmessage = (message) => {
        const { id, method, params, result } = JSON.parse(message.data);
        const place = URL.parse(params?.targetInfo?.url);
        if (method === "Target.targetInfoChanged" && place?.host === LIBRARY_HOST) {
          send(2, "Storage.getCookies", {});
        }
        const cookie = result?.cookies?.find(({ name }) => name === "ezproxy");
        if (id === 2 && cookie !== undefined) {
          clearTimeout(timer);
          resolve(cookie.value);
        }
      };
    });
  });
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
