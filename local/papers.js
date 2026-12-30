/**
 * What local.mjs adds to the page: each year opens the library's list in the user's own
 * browser, and turns dark blue once its paper is in the downloads folder. It runs after
 * app.js and uses its names.
 */

"use strict";

// CityU's sign-in, which goes on to the list whose address follows.
const LIST_URL =
  "https://ezproxy.cityu.edu.hk/login?url=http://lbdata.cityu.edu.hk/exam_paper/";
// Where the browser keeps which papers have been downloaded, as they may be moved later.
const DOWNLOADED_KEY = "downloadedPapers";

// The papers downloaded so far, each e.g. "MA1200 2024-2025".
const downloaded = new Set(readDownloaded());
// The years drawn: { tag, name }, named the same way.
let tags = [];

/**
 * Read which papers were downloaded before.
 *
 * Returns:
 *     string[]: e.g. ["MA1200 2024-2025"]; empty when the browser keeps nothing for sites.
 */
function readDownloaded() {
  try {
    return JSON.parse(localStorage.getItem(DOWNLOADED_KEY)) ?? [];
  } catch {
    return [];
  }
}

/**
 * Forget the years of the rows that are about to be replaced.
 */
function forgetTags() {
  tags = [];
}

/**
 * Let a year open its list at the library, with the course marked in it.
 *
 * Parameters:
 *     Mandatory:
 *         - tag (HTMLAnchorElement): From drawTag.
 *         - course (string): e.g. "MA1200".
 *         - list (object): One of its lists in papers.
 */
function linkTag(tag, course, { year, department }) {
  tag.href = `${LIST_URL}${year}/${department}/index.html#:~:text=${course}`;
  tag.target = "_blank";
  tag.rel = "noreferrer";
  tag.ariaLabel = `${course} ${year}`;
  tags.push({ tag, name: `${course} ${year}` });
}

/**
 * Show which of the drawn years have been downloaded.
 */
function showDownloaded() {
  for (const { tag, name } of tags) {
    if (downloaded.has(name)) {
      tag.dataset.saved = "true";
      tag.title = "Downloaded";
    }
  }
}

/**
 * Ask local.mjs what is in the downloads folder now.
 */
async function checkDownloads() {
  let answer;
  try {
    const response = await fetch("downloads");
    if (!response.ok) {
      throw new Error(await response.text());
    }
    answer = await response.json();
  } catch (error) {
    element["downloads-text"].textContent = error.message;
    return;
  }

  element["downloads-text"].textContent = "";
  element["downloads-folder"].textContent = answer.folder;
  for (const eachName of answer.papers) {
    downloaded.add(eachName);
  }
  try {
    localStorage.setItem(DOWNLOADED_KEY, JSON.stringify([...downloaded]));
  } catch {
    // The browser keeps nothing for sites: it lasts until the page is closed.
  }
  showDownloaded();
}

// Coming back from the library's tab, there may be a new paper.
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    checkDownloads();
  }
});
checkDownloads();
