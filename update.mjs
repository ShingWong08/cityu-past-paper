/**
 * Reads which courses have past papers from the library's Primo catalogue, and writes them
 * to page/catalogue.js, with those that are new since the last time. The page cannot read
 * the catalogue itself, as Primo does not let other sites' pages in. Run it with:
 * node update.mjs
 */

import { readFile, writeFile } from "node:fs/promises";

const PRIMO_URL = "https://julac-cuh.primo.exlibrisgroup.com/primaws/rest/pub";
const INSTITUTION = "852JULAC_CUH";
const VIEW = "852JULAC_CUH:CUH";
// Every examination paper record carries this phrase.
const PAPER_RECORDS_QUERY = "any,exact,CityU Examination Papers,AND";
// Primo refuses a guest who pages past the first 500 results, so the catalogue (about 600
// records) is read in parts, by year.
const GUEST_RESULT_LIMIT = 500;
// The first of those years: the oldest papers are from 1996-97; a few years earlier, to be
// sure. It is even, as only the even years are searched for.
const FIRST_YEAR = 1990;
// The most records Primo returns in one page.
const PAGE_SIZE = 100;
const TIMEOUT_MS = 30_000;
// Primo now and then stalls for the whole timeout, then answers the next request at once.
const ATTEMPTS = 2;
// There are 593 lists at the end of 2026, and none goes away. Far fewer means that the read
// went wrong, and must not replace a good file.
const FEWEST_LISTS = 500;
// A record's link to its department's list; older records wrap it in an EZproxy login
// link. The page writes this address from the groups: 2024-2025, MA.
const LIST_URL_PATTERN =
  /http:\/\/lbdata\.cityu\.edu\.hk\/exam_paper\/(\d{4}-\d{4})\/(\w+)\/index\.html/;
// A whole course code among other text: letters, then a digit, as in MA1200, EE334A or
// B4412F, also in "MA1200 -- MA3514" or "LW4634(LLB)".
const COURSE_PATTERN = /\b[A-Z]+\d[A-Z0-9]*\b/g;
const CATALOGUE_FILE = new URL("page/catalogue.js", import.meta.url);

/**
 * Send one request to Primo and read its JSON answer.
 *
 * Parameters:
 *     Mandatory:
 *         - path (string): After PRIMO_URL, e.g. "/pnxs?q=...".
 *         - headers (object): e.g. the guest token.
 * Returns:
 *     Promise<any>: The answer, e.g. an object with docs and info, or the token.
 * Raises:
 *     Error: Primo could not be reached, answered with an error, or did not answer in time.
 */
async function readPrimo(path, headers) {
  for (let attempt = 1; true; attempt += 1) {
    try {
      const signal = AbortSignal.timeout(TIMEOUT_MS);
      const response = await fetch(PRIMO_URL + path, { headers, signal });
      if (!response.ok) {
        throw new Error(`The library catalogue answered HTTP ${response.status}.`);
      }
      return await response.json();
    } catch (error) {
      if (error.name !== "TimeoutError" || attempt === ATTEMPTS) {
        throw error;
      }
    }
  }
}

/**
 * Get every examination paper record of the academic years that a year is in.
 *
 * Parameters:
 *     Mandatory:
 *         - year (number): e.g. 2024, for 2023-24 and 2024-25.
 *         - token (string): Primo's token for a guest.
 * Returns:
 *     Promise<object[]>: The records (Primo "docs").
 * Raises:
 *     Error: Primo failed, or found more records than a guest may read.
 */
async function fetchRecords(year, token) {
  const records = [];
  while (true) {
    const parameters = new URLSearchParams({
      inst: INSTITUTION,
      vid: VIEW,
      tab: "Everything",
      scope: "MyInstitution",
      mode: "advanced",
      q: `${PAPER_RECORDS_QUERY};any,contains,${year},AND`,
      lang: "en",
      skipDelivery: "Y",
      limit: String(PAGE_SIZE),
      offset: String(records.length),
    });
    const { info, docs } = await readPrimo(`/pnxs?${parameters}`, {
      Authorization: `Bearer ${token}`,
    });
    if (info.total > GUEST_RESULT_LIMIT) {
      throw new Error(`Primo has ${info.total} records for ${year}, too many for a guest.`);
    }
    records.push(...docs);
    if (docs.length === 0 || records.length >= info.total) {
      return records;
    }
  }
}

/**
 * Read every department list of papers in the catalogue.
 *
 * Returns:
 *     Promise<string[][]>: Newest first, each with its year, department and courses, e.g.
 *     ["2024-2025", "MA", "MA1200 MA1201"].
 * Raises:
 *     Error: Primo failed, or gave too few lists.
 */
async function readCatalogue() {
  const guest = new URLSearchParams({ isGuest: "true", lang: "en", viewId: VIEW });
  const token = await readPrimo(`/institution/${INSTITUTION}/guestJwt?${guest}`, {});
  // "2024-2025 MA" -> its courses: a list can have several records.
  const coursesByList = new Map();
  // A record has both its years as words, and one of them is even. In an odd year, the next
  // one may have begun.
  const latestYear = new Date().getFullYear() + 1;
  for (let year = FIRST_YEAR; year <= latestYear; year += 2) {
    for (const { pnx } of await fetchRecords(year, token)) {
      const match = LIST_URL_PATTERN.exec((pnx.addata.url ?? []).join(" "));
      if (match === null) {
        continue;
      }
      const name = `${match[1]} ${match[2]}`;
      // Stray years and words in the contents are not course codes, so they are left out.
      const contents = (pnx.display.contents ?? []).join(" ").toUpperCase();
      const courses = coursesByList.get(name) ?? new Set();
      for (const eachCourse of contents.match(COURSE_PATTERN) ?? []) {
        courses.add(eachCourse);
      }
      coursesByList.set(name, courses);
    }
  }
  if (coursesByList.size < FEWEST_LISTS) {
    throw new Error(`Primo gave only ${coursesByList.size} lists, so nothing was written.`);
  }

  const lists = [];
  for (const [name, courses] of coursesByList) {
    lists.push([...name.split(" "), [...courses].sort().join(" ")]);
  }

  return lists.sort(
    (first, second) => second[0].localeCompare(first[0]) || first[1].localeCompare(second[1]),
  );
}

/**
 * Read what page/catalogue.js has from the last time.
 *
 * Returns:
 *     Promise<object>: names (Set<string>), every paper as nameList in app.js names it,
 *     e.g. "MA1200 2024-2025 MA"; and added, the last ones that were new: { on, names }.
 * Raises:
 *     Error: The file is not there or not as this script writes it.
 */
async function readLastCatalogue() {
  const text = await readFile(CATALOGUE_FILE, "utf8");
  const names = new Set();
  for (const [, line] of text.matchAll(/^ {4}(\[.+\]),$/gm)) {
    for (const eachName of nameCourses(JSON.parse(line))) {
      names.add(eachName);
    }
  }
  const [, added] = text.match(/^ {2}added: (.+),$/m);

  return { names, added: JSON.parse(added) };
}

/**
 * Name the courses of a list, as nameList in app.js does.
 *
 * Parameters:
 *     Mandatory:
 *         - list (string[]): As readCatalogue gives it.
 * Returns:
 *     string[]: e.g. ["MA1200 2024-2025 MA", "MA1201 2024-2025 MA"].
 */
function nameCourses([year, department, courses]) {
  const names = [];
  for (const eachCourse of courses.split(" ")) {
    names.push(`${eachCourse} ${year} ${department}`);
  }

  return names;
}

const last = await readLastCatalogue();
const lists = await readCatalogue();
const today = new Date().toISOString().slice(0, 10);
const lines = [];
const newNames = [];
for (const eachList of lists) {
  lines.push(`    ${JSON.stringify(eachList)},`);
  for (const eachName of nameCourses(eachList)) {
    if (!last.names.has(eachName)) {
      newNames.push(eachName);
    }
  }
}
let { added } = last;
if (newNames.length > 0) {
  added = { on: today, names: newNames };
}
const script = `// Written by update.mjs from the library's catalogue; changes here are lost.
// added has the last papers that were new, each with its course, year and department. Each
// list has its academic year, its department, and the courses it has papers of.
const CATALOGUE = {
  updated: "${today}",
  added: ${JSON.stringify(added)},
  lists: [
${lines.join("\n")}
  ],
};
`;
await writeFile(CATALOGUE_FILE, script);
console.log(`Read ${lists.length} lists. New: ${newNames.join(", ") || "none"}.`);
