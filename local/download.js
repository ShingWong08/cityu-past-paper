/**
 * What local.mjs adds to the page: signing in to the library, ticking years, and saving
 * their papers, as a ZIP when there are several. It runs after app.js and uses its names.
 */

"use strict";

// Lists read at the same time.
const PARALLEL_LISTS = 4;
// The most years in one download. The library's rules are against excessive and systematic
// downloading, and all the papers are in the browser's memory until they are saved.
const MAX_YEARS = 300;
// How long a saved file's address stays: the browser may still be reading it.
const SAVE_MS = 60_000;
// Where the browser keeps which years have been saved.
const SAVED_KEY = "savedYears";
// CityU's sign-in opens on the computer that runs local.mjs, so only its own browser can
// use it; another device on the network pastes a cookie.
const canSignInAtCityU = ["localhost", "127.0.0.1"].includes(location.hostname);

// The years saved before, each named as nameList does.
const saved = new Set(readStored(SAVED_KEY));
// The years ticked, named the same way. They stay through other searches.
const picked = new Set();
// The tags drawn: { tag, name }.
let tags = [];
// Every checkbox drawn, with the years it stands for: { tick, names }.
let ticks = [];
// The download that is running, { isStopped }; null when none is.
let download = null;

/**
 * Forget the checkboxes of the rows that are about to be replaced.
 */
function forgetTicks() {
  ticks = [];
  tags = [];
}

/**
 * Tick the years that are new and not saved yet.
 *
 * Parameters:
 *     Mandatory:
 *         - names (string[]): As nameList names them.
 */
function pickNew(names) {
  for (const eachName of names) {
    if (!saved.has(eachName)) {
      picked.add(eachName);
    }
  }
}

/**
 * Give a tag its checkbox, and ink it over when its papers have been saved.
 *
 * Parameters:
 *     Mandatory:
 *         - tag (HTMLElement): From drawTag.
 *         - label (string): What the checkbox is called, e.g. "MA1200 2024-2025".
 *         - name (string): Its year, as nameList names it.
 */
function addTick(tag, label, name) {
  tag.prepend(createTick(label, [name]));
  tags.push({ tag, name });
  if (saved.has(name)) {
    showSaved(tag);
  }
}

/**
 * Ink a tag over.
 *
 * Parameters:
 *     Mandatory:
 *         - tag (HTMLElement): From drawTag.
 */
function showSaved(tag) {
  tag.dataset.saved = "true";
  tag.title = "Downloaded";
}

/**
 * Make a checkbox that picks years.
 *
 * Parameters:
 *     Mandatory:
 *         - label (string): What it is called; "" when text next to it says so.
 *         - names (string[]): The years it stands for: one, a course's or all.
 * Returns:
 *     HTMLInputElement: The checkbox; showPicked ticks it when its years are picked.
 */
function createTick(label, names) {
  const tick = document.createElement("input");
  tick.type = "checkbox";
  if (label !== "") {
    tick.ariaLabel = label;
  }
  tick.addEventListener("change", () => {
    for (const eachName of names) {
      if (tick.checked) {
        picked.add(eachName);
      } else {
        picked.delete(eachName);
      }
    }
    showPicked();
  });
  ticks.push({ tick, names });

  return tick;
}

/**
 * Show what is picked: every checkbox follows its years, a dash for some of them, and the
 * bar counts them.
 */
function showPicked() {
  for (const { tick, names } of ticks) {
    let pickedCount = 0;
    for (const eachName of names) {
      pickedCount += Number(picked.has(eachName));
    }
    tick.checked = pickedCount === names.length;
    tick.indeterminate = pickedCount > 0 && pickedCount < names.length;
  }

  if (download !== null) {
    // The bar shows how it goes.
    return;
  }
  const courses = new Set();
  for (const eachName of picked) {
    courses.add(eachName.split(" ")[0]);
  }
  showBar(`${countNoun(picked.size, "year")} of ${countNoun(courses.size, "course")}.`, []);
  element.bar.hidden = picked.size === 0;
}

/**
 * Show the bar under the list.
 *
 * Parameters:
 *     Mandatory:
 *         - text (string): e.g. "9 years of 1 course.".
 *         - problems (string[]): What could not be saved, a line each.
 */
function showBar(text, problems) {
  element.bar.hidden = false;
  rollText(element["bar-text"], text);
  element.problems.textContent = problems.join("\n");
  element["untick-button"].hidden = download !== null;
  let label = "Download";
  if (download !== null) {
    label = "Stop";
  }
  swapLabel(element["download-button"], label);
}

/**
 * Sort the picked years by the list they are in.
 *
 * Returns:
 *     Map<string, Set<string>>: e.g. "2024-2025/MA" -> {"MA1200", "MA1201"}.
 */
function groupPicked() {
  const coursesByList = new Map();
  for (const eachName of picked) {
    const [course, year, department] = eachName.split(" ");
    const list = `${year}/${department}`;
    const courses = coursesByList.get(list) ?? new Set();
    coursesByList.set(list, courses.add(course));
  }

  return coursesByList;
}

/**
 * Download the picked years and save them, or stop the download that is running.
 */
async function runDownload() {
  if (download !== null) {
    download.isStopped = true;
    download = null;
    showPicked();
    return;
  }
  if (picked.size > MAX_YEARS) {
    showBar(`Tick ${MAX_YEARS} years or fewer at a time.`, []);
    return;
  }
  if (libraryCookie === "") {
    askSignIn("");
    return;
  }

  const run = { isStopped: false };
  download = run;
  const waiting = groupPicked().entries();
  const yearCount = picked.size;
  const names = [];
  const files = [];
  const problems = [];
  let doneCount = 0;
  let signInError = null;
  showBar(`0 of ${countNoun(yearCount, "year")}`, []);

  /**
   * Take lists that wait to be read, one after another, until none is left.
   */
  async function readLists() {
    for (const [list, courses] of waiting) {
      try {
        const found = await fetchPapers(list, courses);
        const [year, department] = list.split("/");
        for (const eachFile of found.files) {
          names.push(nameList(eachFile.course, { year, department }));
        }
        files.push(...found.files);
        problems.push(...found.problems);
      } catch (error) {
        if (error instanceof SignInError) {
          signInError = error;
          run.isStopped = true;
          return;
        }
        problems.push(`${list}: ${error.message}`);
      }
      if (run.isStopped) {
        return;
      }
      doneCount += courses.size;
      showBar(`${doneCount} of ${countNoun(yearCount, "year")}`, problems);
    }
  }

  const readers = [];
  for (let number = 0; number < PARALLEL_LISTS; number += 1) {
    readers.push(readLists());
  }
  await Promise.all(readers);
  if (download !== run) {
    // Stopped by the user, who may have started another since.
    return;
  }

  download = null;
  if (files.length > 0) {
    saveFiles(files);
    markSaved(names);
  }
  showPicked();
  showBar(`Saved ${countNoun(files.length, "paper")}`, problems.sort());
  if (signInError !== null) {
    askSignIn(signInError.message);
  }
}

/**
 * Save papers to the user's downloads: one as it is, several in a ZIP.
 *
 * Parameters:
 *     Mandatory:
 *         - files (object[]): At least one, as fetchPapers gives them.
 */
function saveFiles(files) {
  const link = document.createElement("a");
  let blob;
  if (files.length === 1) {
    blob = new Blob([files[0].bytes], { type: "application/pdf" });
    link.download = `${files[0].name}.pdf`;
  } else {
    files.sort((first, second) => first.name.localeCompare(second.name));
    const entries = [];
    for (const { course, name, bytes } of files) {
      // A folder for each course.
      entries.push({ name: `${course}/${name}.pdf`, bytes });
    }
    blob = createZIP(entries);
    link.download = "CityU Past Papers.zip";
  }
  link.href = URL.createObjectURL(blob);
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), SAVE_MS);
}

/**
 * Remember which years have been saved, ink their tags over and untick them, so what is
 * left ticked is what a next download still has to get.
 *
 * Parameters:
 *     Mandatory:
 *         - names (string[]): As nameList names them.
 */
function markSaved(names) {
  for (const eachName of names) {
    saved.add(eachName);
    picked.delete(eachName);
  }
  store(SAVED_KEY, [...saved]);
  for (const { tag, name } of tags) {
    if (saved.has(name)) {
      showSaved(tag);
    }
  }
}

/**
 * Open the sign-in form, at the first thing the user can use in it.
 *
 * Parameters:
 *     Mandatory:
 *         - message (string): Why it is needed; "" when that is plain.
 */
function askSignIn(message) {
  element["access-title"].textContent = "Sign in";
  element["access-text"].textContent = message;
  element.access.open = true;
  if (canSignInAtCityU) {
    element["city-button"].focus();
    return;
  }
  element.cookie.focus();
  element.cookie.select();
}

/**
 * Try the cookie that is typed, and keep it when the library lets the user in.
 *
 * Parameters:
 *     Mandatory:
 *         - event (SubmitEvent): From the sign-in form.
 */
async function signIn(event) {
  event.preventDefault();
  const before = libraryCookie;
  element["access-text"].textContent = "Checking…";
  element["access-button"].disabled = true;
  try {
    libraryCookie = readCookie();
    await fetchFile(TEST_PATH);
    keepCookie(libraryCookie);
  } catch (error) {
    libraryCookie = before;
    element["access-text"].textContent = error.message;
  }
  element["access-button"].disabled = false;
}

/**
 * Sign in with a CityU account: local.mjs opens CityU's own page in a new window, and
 * answers once the user is in.
 */
async function signInAtCityU() {
  element["access-text"].textContent = "Sign in in the new window…";
  element["city-button"].disabled = true;
  try {
    const response = await fetch("sign-in", { method: "POST" });
    const { cookie, error } = await response.json();
    if (error !== undefined) {
      throw new Error(error);
    }
    keepCookie(cookie);
  } catch (error) {
    element["access-text"].textContent = error.message;
  }
  element["city-button"].disabled = false;
}

/**
 * Keep a cookie that works, and close the form.
 *
 * Parameters:
 *     Mandatory:
 *         - cookie (string): The value of ezproxy.
 */
function keepCookie(cookie) {
  libraryCookie = cookie;
  store(COOKIE_KEY, cookie);
  showAccess();
  element.access.open = false;
}

/**
 * Read the library's cookie that is typed.
 *
 * Returns:
 *     string: The value of ezproxy, also from a whole Cookie header.
 */
function readCookie() {
  const typed = element.cookie.value.trim();
  const match = /ezproxy[ln]?=([^\s;]+)/.exec(typed);

  return match?.[1] ?? typed;
}

/**
 * Show in the form whether the user is signed in.
 */
function showAccess() {
  element["access-title"].textContent = "Sign in";
  if (libraryCookie !== "") {
    element["access-title"].textContent = "Signed in";
  }
  element["access-text"].textContent = "";
  element["sign-out-button"].hidden = libraryCookie === "";
  element.cookie.value = libraryCookie;
}

/**
 * Forget the cookie.
 */
function signOut() {
  libraryCookie = "";
  store(COOKIE_KEY, "");
  showAccess();
}

element["untick-button"].addEventListener("click", () => {
  picked.clear();
  showPicked();
});
element["download-button"].addEventListener("click", runDownload);
element["access-form"].addEventListener("submit", signIn);
element["city-button"].addEventListener("click", signInAtCityU);
element["sign-out-button"].addEventListener("click", signOut);
addEventListener("beforeunload", (event) => {
  // Leaving the page loses what has been fetched, so the browser asks first.
  if (download !== null) {
    event.preventDefault();
  }
});

element["city-part"].hidden = !canSignInAtCityU;
if (!canSignInAtCityU) {
  element["privacy-text"].textContent =
    "Your cookie goes through the computer running this server on your local network.";
}
showAccess();
