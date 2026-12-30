/**
 * The library's lists and papers, through the user's own relay (worker.js), as a browser
 * lets no page read them itself. How to get in stays in this browser and goes only to the
 * relay.
 */

"use strict";

// A list that is there, to try a sign-in on.
const TEST_PATH = "/exam_paper/2024-2025/MA/index.html";
// Where the papers are; a few lists link to other sites, which the relay does not fetch.
// Through EZproxy the name has more after it.
const LIBRARY_HOST = "lbdata.cityu.edu.hk";
// A little more than the relay gives the library, so its own message comes first.
const TIMEOUT_MS = 70_000;
// A course code among other text, e.g. in "LW4634(LLB)" or "AP4120/AP6120".
const LISTED_COURSE_PATTERN = /\b[A-Z]+\d[A-Z0-9]*\b/g;
// The term at the end of the library's name for a paper, after the year: MA1200-2425A is
// Semester A of 2024-25. Group: A.
const TERM_PATTERN = /-(?:\d{2}|\d{4})([A-Z]+)$/i;
const TERM_NAMES = {
  A: "Semester A",
  B: "Semester B",
  S: "Summer Term",
  // A paper for a course that runs the whole year.
  AB: "Semester A and B",
};
// Said in a paper's name or link when it is not an ordinary one, the questions of an exam.
const MIDTERM_PATTERN = /mid-?\s?term/i;
const ANSWER_PATTERN = /answer|solution|marking/i;
// Characters Windows does not allow in a file name.
const UNSAFE_NAME_PATTERN = /[\\/:*?"<>|]/g;
// Where the browser keeps the way in.
const ACCESS_KEY = "libraryAccess";

/** The library or the relay does not let the user in; the message is for the user. */
class SignInError extends Error {}

/** The relay does not know the password, as when its owner has changed it. */
class PasswordError extends SignInError {}

// The way in: relay, the address of the user's own, "" for the one in settings.js;
// password, RELAY_PASSWORD in it; and cookie, the value of ezproxy, "" until it is given.
// null when signed out; app.js sets it.
let access = readStored(ACCESS_KEY);

/**
 * Read something the browser keeps for this site.
 *
 * Parameters:
 *     Mandatory:
 *         - key (string): e.g. ACCESS_KEY.
 * Returns:
 *     any: As store was given it; null when there is nothing, or the browser keeps nothing
 *     for sites.
 */
function readStored(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

/**
 * Have the browser keep something for this site.
 *
 * Parameters:
 *     Mandatory:
 *         - key (string): e.g. ACCESS_KEY.
 *         - value (any): What JSON can write.
 */
function store(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // The browser keeps nothing for sites: it lasts until the page is closed.
  }
}

/**
 * Whether the user has given a way in, which may have ended.
 *
 * Returns:
 *     boolean: False without a cookie.
 */
function hasAccess() {
  return access !== null && access.cookie !== "";
}

/**
 * Ask the relay for a list or paper of the library.
 *
 * Parameters:
 *     Mandatory:
 *         - path (string): e.g. TEST_PATH.
 * Returns:
 *     Promise<Response>: The answer, which can be any but a refused password.
 * Raises:
 *     PasswordError: The password is wrong.
 *     Error: The relay could not be reached.
 */
async function askRelay(path) {
  let response;
  try {
    response = await fetch(new URL(path, access.relay || SETTINGS.sharedRelay), {
      headers: {
        Authorization: `Bearer ${access.password}`,
        "X-Library-Cookie": access.cookie,
      },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    throw new Error("The relay did not answer.", { cause: error });
  }
  if (response.status === 403) {
    throw new PasswordError(await response.text());
  }

  return response;
}

/**
 * Check the relay's password, and the cookie if there is one.
 *
 * Returns:
 *     Promise<boolean>: Whether the library lets the user in with the cookie.
 * Raises:
 *     PasswordError: The password is wrong.
 *     Error: The relay could not be reached, or is not set up.
 */
async function checkRelay() {
  const response = await askRelay(TEST_PATH);
  // 400: the password is right and there is no cookie. 401: the cookie has ended.
  if (!response.ok && response.status !== 400 && response.status !== 401) {
    throw new Error(await response.text());
  }

  return response.ok;
}

/**
 * Fetch a list or paper of the library.
 *
 * Parameters:
 *     Mandatory:
 *         - path (string): e.g. TEST_PATH.
 * Returns:
 *     Promise<Uint8Array>: The list or paper.
 * Raises:
 *     SignInError: The cookie has ended; PasswordError, when the password is wrong.
 *     Error: The relay could not be reached, or the library failed.
 */
async function fetchFile(path) {
  const response = await askRelay(path);
  if (response.status === 401) {
    throw new SignInError(await response.text());
  }
  if (!response.ok) {
    throw new Error(await response.text());
  }

  return new Uint8Array(await response.arrayBuffer());
}

/**
 * Name a paper by what the library says of it.
 *
 * Parameters:
 *     Mandatory:
 *         - course (string): e.g. "LW2903".
 *         - year (string): e.g. "2025-2026".
 *         - libraryName (string): Its file name there without .pdf, e.g. "LW2903-2526A".
 *         - label (string): What its link says, e.g. "Sem A 2025-26".
 * Returns:
 *     string: e.g. "LW2903 2025-2026 Semester A Exam Question"; with the library's name
 *     after it when that does not tell the term.
 */
function namePaper(course, year, libraryName, label) {
  const [, letters = ""] = TERM_PATTERN.exec(libraryName) ?? [];
  const term = TERM_NAMES[letters.toUpperCase()];
  const text = `${libraryName} ${label}`;
  let kind = "Exam";
  if (MIDTERM_PATTERN.test(text)) {
    kind = "Midterm";
  }
  let part = "Question";
  if (ANSWER_PATTERN.test(text)) {
    part = "Answer";
  }
  if (term === undefined) {
    return `${course} ${year} ${kind} ${part} (${libraryName})`;
  }

  return `${course} ${year} ${term} ${kind} ${part}`;
}

/**
 * Add the library's own names to papers with the same name, so that neither replaces the
 * other: some lists before 2005 have two for one term.
 *
 * Parameters:
 *     Mandatory:
 *         - files (object[]): As fetchPapers gives them; their names are changed.
 */
function separateNames(files) {
  const counts = new Map();
  for (const { name } of files) {
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  for (const eachFile of files) {
    if (counts.get(eachFile.name) > 1) {
      eachFile.name += ` (${eachFile.libraryName})`;
    }
  }
}

/**
 * Fetch the papers that a list has of some courses.
 *
 * Parameters:
 *     Mandatory:
 *         - list (string): e.g. "2024-2025/MA".
 *         - courses (Set<string>): e.g. {"MA1200"}.
 * Returns:
 *     Promise<object>: files, each { course, name, libraryName, bytes }, the names without
 *     .pdf; and problems (string[]), what could not be fetched and why.
 * Raises:
 *     SignInError: The user is not let in any more.
 *     Error: The list could not be fetched.
 */
async function fetchPapers(list, courses) {
  const [year] = list.split("/");
  const listURL = `http://${LIBRARY_HOST}/exam_paper/${list}/index.html`;
  const listHTML = new TextDecoder().decode(await fetchFile(new URL(listURL).pathname));
  const page = new DOMParser().parseFromString(listHTML, "text/html");
  const files = [];
  const problems = [];
  const missing = new Set(courses);
  for (const eachRow of page.querySelectorAll("tr:not(:has(table))")) {
    const codeCell = eachRow.cells[0]?.textContent.toUpperCase() ?? "";
    const codes = codeCell.match(LISTED_COURSE_PATTERN) ?? [];
    // A paper shared by several courses goes with the first one wanted.
    const course = codes.find((code) => courses.has(code));
    if (course === undefined) {
      continue;
    }
    for (const eachLink of eachRow.querySelectorAll('a[href$=".pdf" i]')) {
      for (const eachCode of codes) {
        missing.delete(eachCode);
      }
      const url = new URL(eachLink.getAttribute("href"), listURL);
      const paperName = url.pathname.split("/").pop().replaceAll(UNSAFE_NAME_PATTERN, "_");
      const libraryName = paperName.replace(/\.pdf$/i, "");
      try {
        files.push({
          course,
          name: namePaper(course, year, libraryName, eachLink.textContent),
          libraryName,
          bytes: await fetchPaper(url),
        });
      } catch (error) {
        if (error instanceof SignInError) {
          throw error;
        }
        problems.push(`${course} ${year}, ${paperName}: ${error.message}`);
      }
    }
  }
  for (const eachCourse of missing) {
    problems.push(`${eachCourse} ${year}: not in the library's list`);
  }
  separateNames(files);

  return { files, problems };
}

/**
 * Fetch one paper.
 *
 * Parameters:
 *     Mandatory:
 *         - url (URL): Its address, as the list has it.
 * Returns:
 *     Promise<Uint8Array>: The PDF.
 * Raises:
 *     SignInError: The user is not let in any more.
 *     Error: It is on another site, could not be fetched, or is no PDF.
 */
async function fetchPaper(url) {
  if (!url.hostname.startsWith(LIBRARY_HOST)) {
    throw new Error(`on another site, ${url}`);
  }
  const bytes = await fetchFile(url.pathname);
  if (new TextDecoder().decode(bytes.subarray(0, 4)) !== "%PDF") {
    throw new Error("not a PDF");
  }

  return bytes;
}
