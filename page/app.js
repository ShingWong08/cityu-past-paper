/**
 * The page. It finds the courses that a code, a name or a JUPAS code stands for, and shows
 * a row for each, with a tag for each academic year it has papers in. The courses come from
 * catalogue.js and programmes.js. It asks the library for nothing: signing in and
 * downloading are in the folder local, which only local.mjs adds to the page.
 */

"use strict";

// Rows drawn at most under one heading: * finds thousands of courses, which would freeze
// the page.
const MAX_ROWS = 300;
// Suggestions drawn at most: more than anyone scrolls through, and still quick to draw at
// every letter. The programmes, 60, all fit.
const MAX_SUGGESTIONS = 60;
// The most different years that are labelled one by one, as they fit beside a course in one
// line. With more, several courses share a table with the years along its top.
const MAX_LABELLED_YEARS = 5;
// A course code or its start: a letter and at least one more character, e.g. MA1200, MA12
// or B4412F. One letter alone would match too many.
const CODE_PATTERN = /^[A-Z][A-Z0-9]+$/;
const JUPAS_CODE_PATTERN = /^JS\d{4}$/;
// Where an earlier version of the page kept the sign-in to a relay.
const OLD_ACCESS_KEY = "libraryAccess";

const element = {};
for (const eachElement of document.querySelectorAll("[id]")) {
  element[eachElement.id] = eachElement;
}

// Whether local.mjs serves the page: only then it has the bar to download with.
const isLocal = element.bar !== undefined;
// Phones and tablets, where the keyboard takes half of the screen.
const hasNoHover = matchMedia("(hover: none)");
// Every course in the library -> its lists, newest first, each { year, department }.
const papers = readCatalogue();
// Every programme and course the search field can find.
const codes = listCodes();
// Course -> its name, "" when no curriculum has it now.
const titles = new Map();
for (const { code, title } of codes) {
  titles.set(code, title);
}
// The years along the top of the table, newest first; empty when each tag says its own.
let columns = [];
// What the text being typed can stand for, and which of it Enter searches for; -1 for none.
let suggestions = [];
let activeIndex = -1;

/**
 * Turn the library's lists into the courses that are in them.
 *
 * Returns:
 *     Map<string, object[]>: e.g. "MA1200" -> [{ year: "2024-2025", department: "MA" }].
 */
function readCatalogue() {
  const found = new Map();
  for (const [year, department, courses] of CATALOGUE.lists) {
    for (const eachCourse of courses.split(" ")) {
      if (!found.has(eachCourse)) {
        found.set(eachCourse, []);
      }
      found.get(eachCourse).push({ year, department });
    }
  }

  return found;
}

/**
 * List every programme and course, those most likely wanted first.
 *
 * Returns:
 *     object[]: The programmes, then the courses that have a name and papers, only papers,
 *     and only a name; each part in the order of its codes. Each has its code; title, ""
 *     for a course that no curriculum has now; years, from its first papers to its last,
 *     e.g. "2012-2025", "" without papers; and courseCount, 0 for a course.
 */
function listCodes() {
  const programmes = [];
  const titles = new Map();
  for (const [code, { title, groups }] of Object.entries(PROGRAMMES)) {
    let courseCount = 0;
    for (const eachGroup of Object.values(groups)) {
      for (const [eachCourse, courseTitle] of Object.entries(eachGroup)) {
        titles.set(eachCourse, courseTitle);
        courseCount += 1;
      }
    }
    programmes.push({ code, title, years: "", courseCount });
  }

  const complete = [];
  const unnamed = [];
  const withoutPapers = [];
  for (const code of [...new Set([...titles.keys(), ...papers.keys()])].sort()) {
    const course = { code, title: titles.get(code) ?? "", years: "", courseCount: 0 };
    if (!papers.has(code)) {
      withoutPapers.push(course);
      continue;
    }
    const lists = papers.get(code);
    const [first] = lists.at(-1).year.split("-");
    const [, last] = lists[0].year.split("-");
    course.years = `${first}-${last}`;
    if (course.title === "") {
      unnamed.push(course);
    } else {
      complete.push(course);
    }
  }

  return [...programmes, ...complete, ...unnamed, ...withoutPapers];
}

/**
 * Show a field's error in place of its help, or the help again.
 *
 * Parameters:
 *     Mandatory:
 *         - field (HTMLElement): An input whose help is its aria-describedby.
 *         - message (string): The error; "" puts the help back.
 */
function showFieldError(field, message) {
  const help = element[field.getAttribute("aria-describedby")];
  help.dataset.help ??= help.textContent;
  help.textContent = message || help.dataset.help;
  field.setAttribute("aria-invalid", String(message !== ""));
}

/**
 * Write a number with its noun.
 *
 * Parameters:
 *     Mandatory:
 *         - count (number): e.g. 2.
 *         - noun (string): In the singular, e.g. "course".
 * Returns:
 *     string: e.g. "2 courses".
 */
function countNoun(count, noun) {
  if (count === 1) {
    return `1 ${noun}`;
  }

  return `${count.toLocaleString("en")} ${noun}s`;
}

/**
 * Make an element.
 *
 * Parameters:
 *     Mandatory:
 *         - tagName (string): e.g. "span".
 *         - className (string): "" for none.
 *     Optional:
 *         - text (string): What it says.
 *     Default:
 *         - text: ""
 * Returns:
 *     HTMLElement: The element, not on the page yet.
 */
function createNode(tagName, className, text = "") {
  const node = document.createElement(tagName);
  if (className !== "") {
    node.className = className;
  }
  node.textContent = text;

  return node;
}

/**
 * Find the code or name that is being typed, which ends at the cursor.
 *
 * Returns:
 *     object: text, e.g. "cs2" after "MA1200, cs2" and "lin alg" after "MA1200 lin alg", ""
 *     after a finished code or inside a word; and its start and end in the field.
 */
function readUnfinished() {
  const { value, selectionStart: end } = element.courses;
  if (/^[^\s,，、;]/.test(value.slice(end))) {
    return { text: "", start: end, end };
  }

  const [part] = value.slice(0, end).match(/[^,，、;]*$/);
  const text = part.replace(/^(?:\s*(?:[a-z]+\d\w*|\*)\s+)+/i, "").trimStart();

  return { text, start: end - text.length, end };
}

/**
 * Write what was typed as the codes are written: in upper case, and in ASCII when an input
 * method for Chinese typed it full width.
 *
 * Parameters:
 *     Mandatory:
 *         - text (string): e.g. "ｍａ1200".
 * Returns:
 *     string: e.g. "MA1200".
 */
function writeCode(text) {
  return text.normalize("NFKC").trim().toUpperCase();
}

/**
 * Find what a text can stand for: the codes that start with it, then those whose name has
 * a word starting with each of its words. When several courses with papers start with it,
 * searching for all of them comes first.
 *
 * Parameters:
 *     Mandatory:
 *         - text (string): e.g. "ma12" or "computer sci"; "" for every programme.
 * Returns:
 *     object[]: Each with its code, title, note (what there is of it) and isEvery (whether
 *     it stands for several courses).
 */
function findSuggestions(text) {
  const typed = writeCode(text);
  const words = typed.match(/[A-Z0-9]+/g) ?? [];
  const byCode = [];
  const byName = [];
  let paperCount = 0;
  for (const eachCode of codes) {
    const isProgramme = eachCode.courseCount > 0;
    if (typed === "" && !isProgramme) {
      continue;
    }
    if (eachCode.code.startsWith(typed) || typed === "*") {
      byCode.push(eachCode);
      paperCount += Number(eachCode.years !== "");
    } else if (words.length > 0 && hasWords(eachCode.title, words)) {
      byName.push(eachCode);
    }
  }
  // The code that is typed in full, then the order of listCodes. Of the names,
  // those that begin with what is typed, then the shortest.
  byCode.sort((first, second) => Number(second.code === typed) - Number(first.code === typed));
  byName.sort(
    (first, second) =>
      rankName(first, words[0]) - rankName(second, words[0]) ||
      first.title.length - second.title.length,
  );

  const found = [];
  if (typed === "*") {
    byCode.length = 0;
    found.push(createEvery(typed, "Every course in the library", paperCount));
  } else if (typed.length > 1 && paperCount > 1 && byCode[0].code !== typed) {
    found.push(createEvery(typed, `Every course starting with ${typed}`, paperCount));
  }
  for (const eachCode of [...byCode, ...byName]) {
    const { code, title } = eachCode;
    found.push({ code, title, note: describeCode(eachCode), isEvery: false });
  }

  return found;
}

/**
 * Make the suggestion that stands for several courses.
 *
 * Parameters:
 *     Mandatory:
 *         - code (string): What to search for, e.g. "MA12" or "*".
 *         - title (string): e.g. "Every course starting with MA12".
 *         - paperCount (number): How many courses with papers it finds.
 * Returns:
 *     object: As findSuggestions returns them.
 */
function createEvery(code, title, paperCount) {
  return { code, title, note: countNoun(paperCount, "course"), isEvery: true };
}

/**
 * Say what there is of a programme or course.
 *
 * Parameters:
 *     Mandatory:
 *         - code (object): One of codes.
 * Returns:
 *     string: "72 courses" for a programme, else "Papers 2012-2025" or "No papers".
 */
function describeCode(code) {
  if (code.courseCount > 0) {
    return countNoun(code.courseCount, "course");
  }
  if (code.years === "") {
    return "No papers";
  }

  return `Papers ${code.years}`;
}

/**
 * Rank a code among those found by name: programmes, courses with papers, courses without;
 * in each, the names that begin with the first word typed before the others.
 *
 * Parameters:
 *     Mandatory:
 *         - code (object): One of codes.
 *         - word (string): In upper case, e.g. "CALCULUS".
 * Returns:
 *     number: From 0, for the first, to 5.
 */
function rankName(code, word) {
  const rank = Number(!code.title.toUpperCase().startsWith(word));
  if (code.courseCount > 0) {
    return rank;
  }
  if (code.years !== "") {
    return rank + 2;
  }

  return rank + 4;
}

/**
 * Whether a name has a word starting with each of some words.
 *
 * Parameters:
 *     Mandatory:
 *         - title (string): e.g. "BSc Computer Science".
 *         - words (string[]): In upper case, e.g. ["COMPUTER", "SCI"].
 * Returns:
 *     boolean: True for the example.
 */
function hasWords(title, words) {
  const name = ` ${title.toUpperCase().replaceAll(/[^A-Z0-9]+/g, " ")}`;
  for (const eachWord of words) {
    if (!name.includes(` ${eachWord}`)) {
      return false;
    }
  }

  return true;
}

/**
 * List under the field what the text being typed can stand for; in an empty field, the
 * programmes. After a finished code there is nothing to list.
 */
function showMenu() {
  const { text } = readUnfinished();
  const isEmpty = element.courses.value === "";
  element["clear-button"].hidden = isEmpty;
  if (text === "" && !isEmpty) {
    hideMenu();
    return;
  }

  let heightBefore = 0;
  if (!element.menu.hidden) {
    heightBefore = element.menu.offsetHeight;
  }
  const found = findSuggestions(text);
  // The one for every course is not a course itself, so it does not count.
  const everyCount = Number(found[0]?.isEvery ?? false);
  suggestions = found.slice(0, everyCount + MAX_SUGGESTIONS);
  const items = [];
  for (const [index, suggestion] of suggestions.entries()) {
    items.push(drawSuggestion(suggestion, index));
  }
  element.suggestions.replaceChildren(...items);
  // The mark is a window on the same rows in its own colours, so they change as it passes.
  element["mark-rows"].replaceChildren();
  for (const eachItem of items) {
    const copy = eachItem.cloneNode(true);
    copy.removeAttribute("id");
    copy.removeAttribute("role");
    element["mark-rows"].append(copy);
  }
  element["menu-list"].hidden = items.length === 0;
  element["menu-text"].textContent = describeMenu(text, found.length - everyCount);
  element.menu.hidden = false;
  element.courses.setAttribute("aria-expanded", "true");
  element["menu-list"].scrollTop = 0;
  if (hasNoHover.matches) {
    // The keyboard covers the lower half, so the field goes to the top.
    element.finder.scrollIntoView();
  }
  let marked = 0;
  if (isEmpty) {
    // Enter has nothing to search for yet.
    marked = -1;
  }
  delete element["menu-list"].dataset.isSliding;
  markSuggestion(marked);
  growMenu(element.menu, heightBefore);
}

/**
 * Make a suggestion's row.
 *
 * Parameters:
 *     Mandatory:
 *         - suggestion (object): One of suggestions.
 *         - index (number): Its place in them.
 * Returns:
 *     HTMLElement: The row, not on the page yet.
 */
function drawSuggestion(suggestion, index) {
  const item = createNode("li", "option");
  item.id = `suggestion-${index}`;
  item.role = "option";
  item.append(
    createNode("span", "option__code", suggestion.code),
    createNode("span", "option__title", suggestion.title),
    createNode("span", "option__note", suggestion.note),
  );
  item.addEventListener("click", () => {
    markSuggestion(index);
    element["search-form"].requestSubmit();
  });

  return item;
}

/**
 * Say under the suggestions what they do not say themselves.
 *
 * Parameters:
 *     Mandatory:
 *         - text (string): What is being typed.
 *         - count (number): How many programmes and courses match, with those not drawn.
 * Returns:
 *     string: "" when there is nothing to add.
 */
function describeMenu(text, count) {
  if (text === "") {
    return "These are the JUPAS programmes. For a course, type its code or name.";
  }
  if (suggestions.length === 0) {
    return (
      `Nothing matches “${text}”. Check the code, or type a word of the name, such as` +
      " calculus."
    );
  }
  if (count > MAX_SUGGESTIONS) {
    return (
      `The first ${MAX_SUGGESTIONS} of ${count.toLocaleString("en")}. Type more to` +
      " narrow them down."
    );
  }

  return "";
}

/**
 * Mark the suggestion that Enter searches for, and show after the cursor what Tab fills in.
 *
 * Parameters:
 *     Mandatory:
 *         - index (number): Of suggestions; -1 for none.
 */
function markSuggestion(index) {
  activeIndex = index;
  for (const [itemIndex, item] of [...element.suggestions.children].entries()) {
    item.setAttribute("aria-selected", String(itemIndex === index));
  }
  element.courses.removeAttribute("aria-activedescendant");
  if (suggestions[index]) {
    element.courses.setAttribute("aria-activedescendant", `suggestion-${index}`);
    const { offsetTop, offsetHeight } = element.suggestions.children[index];
    element.mark.style.setProperty("--mark-top", `${offsetTop}px`);
    element.mark.style.setProperty("--mark-bottom", `${offsetTop + offsetHeight}px`);
  }
  if (!element.menu.hidden) {
    // A menu on its way out keeps its mark.
    element.mark.hidden = !suggestions[index];
  }
  showCompletion();
}

/**
 * Find the code that Tab fills in: the marked one, or the first course when the mark is on
 * every course.
 *
 * Returns:
 *     string: e.g. "MA1200"; "" when there is none, or it is typed in full.
 */
function findCompletion() {
  let suggestion = suggestions[activeIndex];
  if (suggestion?.isEvery) {
    suggestion = suggestions[activeIndex + 1];
  }
  if (!suggestion || suggestion.code === writeCode(readUnfinished().text)) {
    return "";
  }

  return suggestion.code;
}

/**
 * Show what Tab fills in after the cursor, when there is room for it.
 */
function showCompletion() {
  element.completion.replaceChildren();
  const { value, scrollWidth, clientWidth } = element.courses;
  const { text, end } = readUnfinished();
  const code = findCompletion();
  if (code === "" || end !== value.length || scrollWidth > clientWidth) {
    return;
  }

  let rest = `  ${code}`;
  if (code.startsWith(writeCode(text))) {
    rest = code.slice(text.length);
  }
  // The typed text, unseen, holds the place in front of the rest.
  element.completion.append(createNode("span", "", value), rest, createNode("kbd", "", "Tab"));
}

/**
 * Hide the menu and what Tab fills in.
 */
function hideMenu() {
  suggestions = [];
  element.menu.hidden = true;
  element.courses.setAttribute("aria-expanded", "false");
  markSuggestion(-1);
}

/**
 * Put a code in the place of what is being typed.
 *
 * Parameters:
 *     Mandatory:
 *         - code (string): e.g. "MA1200", or "MA1200, " to go on with another.
 */
function putCode(code) {
  const { start, end } = readUnfinished();
  element.courses.setRangeText(code, start, end, "end");
  element["clear-button"].hidden = false;
  hideMenu();
}

/**
 * Let Tab fill in, the arrow keys move the mark and Escape close the menu. Tab goes on to
 * the next control when it has nothing to fill in. Enter submits the form.
 *
 * Parameters:
 *     Mandatory:
 *         - event (KeyboardEvent): From the search field.
 */
function useMenuKey(event) {
  if (event.isComposing) {
    return;
  }
  const completion = findCompletion();
  switch (event.key) {
    case "Tab":
      if (event.shiftKey || completion === "") {
        return;
      }
      // Ready for the next code; the search leaves out a comma with nothing after it.
      putCode(`${completion}, `);
      break;
    case "ArrowDown":
      if (element.menu.hidden) {
        showMenu();
      } else {
        moveMark(1);
      }
      break;
    case "ArrowUp":
      moveMark(-1);
      break;
    case "Escape":
      hideMenu();
      break;
    default:
      return;
  }
  event.preventDefault();
}

/**
 * Move the mark to the next suggestion, or past an end to the other one.
 *
 * Parameters:
 *     Mandatory:
 *         - step (number): 1 for down, -1 for up.
 */
function moveMark(step) {
  if (suggestions.length === 0) {
    return;
  }
  let index = activeIndex + step;
  if (index < 0) {
    index = suggestions.length - 1;
  }
  index %= suggestions.length;
  const list = element["menu-list"];
  const scrollBefore = list.scrollTop;
  element.suggestions.children[index].scrollIntoView({ block: "nearest" });
  if (list.scrollTop === scrollBefore) {
    list.dataset.isSliding = "true";
  } else {
    // The rows move under the mark, which stays at the edge.
    delete list.dataset.isSliding;
  }
  markSuggestion(index);
}

/**
 * Search for what is typed, with the marked suggestion in the place of what is unfinished.
 *
 * Parameters:
 *     Mandatory:
 *         - event (SubmitEvent): From the search form.
 */
function submitSearch(event) {
  event.preventDefault();
  const { text } = readUnfinished();
  let suggestion = suggestions[activeIndex];
  if (!suggestion && text !== "") {
    // The menu is closed. A name alone finds nothing, so its first match is taken still.
    [suggestion] = findSuggestions(text);
  }
  if (suggestion) {
    putCode(suggestion.code);
  }
  runSearch();
}

/**
 * Empty the search field for another search.
 */
function clearSearch() {
  element.courses.value = "";
  showFieldError(element.courses, "");
  element.courses.focus();
  showMenu();
}

/**
 * Say what is wrong with the codes typed.
 *
 * Parameters:
 *     Mandatory:
 *         - words (string[]): In upper case, e.g. ["MA1200", "JS1204"].
 * Returns:
 *     string: The message for the user; "" when nothing is.
 */
function checkWords(words) {
  if (words.length === 0) {
    return "Enter a course code, e.g. MA1200, or a JUPAS code, e.g. JS1204.";
  }
  for (const eachWord of words) {
    if (JUPAS_CODE_PATTERN.test(eachWord) && !(eachWord in PROGRAMMES)) {
      return `${eachWord} is not a CityU programme on JUPAS.`;
    }
    if (eachWord !== "*" && !CODE_PATTERN.test(eachWord)) {
      return `${eachWord} is not a course code. Examples: MA1200, MA12, JS1204, *.`;
    }
  }

  return "";
}

/**
 * Search for the codes in the field, and keep them in the address, so the page can be
 * reloaded, or its address sent to someone.
 */
function runSearch() {
  const words = writeCode(element.courses.value).match(/[^\s,、;]+/g) ?? [];
  const typed = [...new Set(words)];
  element.courses.value = typed.join(", ");
  element["clear-button"].hidden = typed.length === 0;
  hideMenu();
  const message = checkWords(typed);
  showFieldError(element.courses, message);
  if (message !== "") {
    element.courses.focus();
    shakeField(element.finder, element["courses-help"]);
    return;
  }
  lookAround(element["search-icon"]);

  history.replaceState(null, "", `?${new URLSearchParams({ courses: typed.join(",") })}`);
  const programmes = [];
  const courses = new Set();
  const missing = [];
  for (const eachWord of typed) {
    if (eachWord in PROGRAMMES) {
      programmes.push(eachWord);
      continue;
    }
    const found = findCourses(eachWord);
    if (found.length === 0) {
      missing.push(eachWord);
    }
    for (const eachCourse of found) {
      courses.add(eachCourse);
    }
  }
  drawFound(programmes, courses);
  element["results-text"].textContent = describeFound(programmes, courses, missing);
  element.found.hidden = programmes.length === 0 && courses.size === 0;
  if (hasNoHover.matches) {
    // A phone's keyboard would cover what was found.
    element.courses.blur();
  }
}

/**
 * Show the courses that got papers when the library was last seen to have new ones. Where
 * they can be downloaded, the years that are new and not saved yet are ticked.
 */
function showNew() {
  const { on, names } = CATALOGUE.added;
  const courses = new Set();
  for (const eachName of names) {
    courses.add(eachName.split(" ")[0]);
  }
  if (isLocal) {
    pickNew(names);
  }
  drawFound([], new Set([...courses].sort()));
  element["results-text"].textContent =
    `New on ${writeDate(on)}: ${countNoun(names.length, "year")} of` +
    ` ${countNoun(courses.size, "course")}. ${describeDownload()}`;
  element.found.hidden = false;
}

/**
 * Write a date for the user.
 *
 * Parameters:
 *     Mandatory:
 *         - date (string): e.g. "2026-12-30".
 * Returns:
 *     string: e.g. "30 December 2026".
 */
function writeDate(date) {
  return new Date(date).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/**
 * Find the courses with papers that a code stands for.
 *
 * Parameters:
 *     Mandatory:
 *         - code (string): A course code or its start, e.g. "CS1302", or "*" for all.
 * Returns:
 *     string[]: e.g. ["CS1302", "CS1302A"]; empty when none has papers.
 */
function findCourses(code) {
  const found = [];
  for (const eachCourse of papers.keys()) {
    if (code === "*" || eachCourse.startsWith(code)) {
      found.push(eachCourse);
    }
  }

  return found.sort();
}

/**
 * Say what a search found and what to do with it; a programme says it in its own heading.
 *
 * Parameters:
 *     Mandatory:
 *         - programmes (string[]): The JUPAS codes searched for.
 *         - courses (Set<string>): The courses that the other codes stand for.
 *         - missing (string[]): The codes that stand for none.
 * Returns:
 *     string: e.g. "3 courses with papers.", then what describeDownload says.
 */
function describeFound(programmes, courses, missing) {
  const texts = [];
  if (programmes.length === 0 && courses.size > 0) {
    texts.push(`${countNoun(courses.size, "course")} with papers.`);
  }
  if (missing.length > 0) {
    texts.push(
      `No papers found for ${missing.join(", ")}. Check the code, or search for` +
        " just the start of it, e.g. MA12.",
    );
  }
  if (programmes.length > 0 || courses.size > 0) {
    texts.push(describeDownload());
  }

  return texts.join(" ");
}

/**
 * Say how to get the papers that are shown.
 *
 * Returns:
 *     string: What to press here, or that it takes the user's own computer.
 */
function describeDownload() {
  if (isLocal) {
    return "Tick the years you want, then press Download.";
  }

  return "To download them, run this page on your own computer: see Download, at the top.";
}

/**
 * Draw each programme, then the other courses that were searched for.
 *
 * Parameters:
 *     Mandatory:
 *         - programmes (string[]): JUPAS codes.
 *         - courses (Set<string>): The courses with papers searched for one by one.
 */
function drawFound(programmes, courses) {
  if (isLocal) {
    forgetTicks();
  }
  columns = listColumns(programmes, courses);
  element["ledger-rows"].classList.toggle("ledger--plain", !isLocal);
  element["ledger-rows"].classList.toggle("ledger--table", columns.length > 0);
  element["ledger-rows"].style.setProperty("--columns", columns.length);
  const rows = document.createDocumentFragment();
  const drawn = new Set();
  for (const eachProgramme of programmes) {
    drawProgramme(eachProgramme, rows, drawn);
  }
  const others = new Map();
  for (const eachCourse of courses) {
    if (!drawn.has(eachCourse)) {
      others.set(eachCourse, titles.get(eachCourse));
    }
  }
  if (programmes.length > 0 && others.size > 0) {
    drawGroup("Other courses", others, rows);
  } else if (others.size > 1) {
    let heading = "Courses";
    if (isLocal) {
      // Its checkbox ticks all of them.
      heading = "All years";
    }
    drawGroup(heading, others, rows);
  } else {
    // One course needs no heading: its own checkbox stands for all of it.
    for (const [course, title] of others) {
      rows.append(drawCourse(course, title));
    }
  }
  element["ledger-rows"].replaceChildren(rows);
  dealRows(element["ledger-rows"]);
  if (isLocal) {
    showPicked();
  }

  const more = element["ledger-more"];
  more.hidden = others.size <= MAX_ROWS;
  more.textContent =
    `These are the first ${MAX_ROWS} of` +
    ` ${countNoun(others.size, "course")}. Type more of a code to see the others.`;
}

/**
 * List the years that a table of some courses needs along its top.
 *
 * Parameters:
 *     Mandatory:
 *         - programmes (string[]): JUPAS codes.
 *         - courses (Set<string>): The courses with papers searched for one by one.
 * Returns:
 *     string[]: e.g. ["2024-2025", "2022-2023"], newest first; empty when there is nothing
 *     to compare, as with one course, or the years are few enough to label one by one.
 */
function listColumns(programmes, courses) {
  const shown = new Set([...courses].slice(0, MAX_ROWS));
  for (const eachProgramme of programmes) {
    for (const eachGroup of Object.values(PROGRAMMES[eachProgramme].groups)) {
      for (const eachCode of Object.keys(eachGroup)) {
        for (const eachCourse of findCourses(eachCode)) {
          shown.add(eachCourse);
        }
      }
    }
  }
  const years = new Set();
  for (const eachCourse of shown) {
    for (const { year } of papers.get(eachCourse)) {
      years.add(year);
    }
  }
  if (shown.size < 2 || years.size <= MAX_LABELLED_YEARS) {
    return [];
  }

  return [...years].sort().reverse();
}

/**
 * Make the row with the years along the top of the table.
 *
 * Returns:
 *     HTMLElement: The row, not on the page yet. Every tag under it says its own year to a
 *     screen reader, so it is hidden from one.
 */
function drawColumns() {
  const row = createNode("li", "course ledger__years");
  row.ariaHidden = "true";
  const years = createNode("div", "tags");
  for (const eachYear of columns) {
    // Two digits each, one above the other, so every column keeps space around it.
    const [first, second] = eachYear.split("-");
    const label = createNode("span", "");
    label.title = eachYear;
    label.append(
      createNode("b", "", first.slice(-2)),
      createNode("span", "", second.slice(-2)),
    );
    years.append(label);
  }
  row.append(years);

  return row;
}

/**
 * Draw a programme: what it is, then all its courses in one list by code, those with papers
 * first.
 *
 * Parameters:
 *     Mandatory:
 *         - code (string): e.g. "JS1204".
 *         - rows (DocumentFragment): Where the rows go.
 *         - drawn (Set<string>): The courses that have a row in some programme; changed.
 */
function drawProgramme(code, rows, drawn) {
  const { title, term, groups } = PROGRAMMES[code];
  const names = [];
  const found = new Map();
  const missing = new Map();
  let courseCount = 0;
  let paperCount = 0;
  for (const eachGroup of Object.values(groups)) {
    for (const [eachCode, courseTitle] of Object.entries(eachGroup)) {
      const listed = findCourses(eachCode);
      courseCount += 1;
      paperCount += Number(listed.length > 0);
      if (listed.length === 0) {
        missing.set(eachCode, courseTitle);
      }
      for (const eachCourse of listed) {
        found.set(eachCourse, courseTitle);
        drawn.add(eachCourse);
        names.push(...nameLists(eachCourse));
      }
    }
  }

  const heading = drawHeading("ledger__programme", `${code} ${title}`, names);
  heading.append(
    createNode(
      "p",
      "ledger__note",
      `${term} intake:` + ` ${countNoun(courseCount, "course")}, ${paperCount} with papers`,
    ),
  );
  rows.append(heading);
  if (columns.length > 0 && found.size > 0) {
    rows.append(drawColumns());
  }
  for (const [course, courseTitle] of [...[...found].sort(), ...[...missing].sort()]) {
    rows.append(drawCourse(course, courseTitle));
  }
}

/**
 * Draw a heading and under it a row for each course, up to MAX_ROWS.
 *
 * Parameters:
 *     Mandatory:
 *         - text (string): The heading, e.g. "Other courses".
 *         - courses (Map<string, string>): Courses with papers, each with its name.
 *         - rows (DocumentFragment): Where the rows go.
 */
function drawGroup(text, courses, rows) {
  const names = [];
  for (const eachCourse of courses.keys()) {
    names.push(...nameLists(eachCourse));
  }
  rows.append(drawHeading("ledger__group", text, names));
  if (columns.length > 0) {
    rows.append(drawColumns());
  }
  for (const [course, title] of [...courses].slice(0, MAX_ROWS)) {
    rows.append(drawCourse(course, title));
  }
}

/**
 * Make a heading, with a checkbox for all the years under it where they can be downloaded.
 *
 * Parameters:
 *     Mandatory:
 *         - className (string): "ledger__programme" or "ledger__group".
 *         - text (string): What it says.
 *         - names (string[]): The years under it, as nameList names them.
 * Returns:
 *     HTMLElement: The row with the heading, not on the page yet.
 */
function drawHeading(className, text, names) {
  const label = createNode("label", "ledger__label");
  if (isLocal && names.length > 0) {
    label.append(createTick("", names));
  }
  label.append(text);
  const heading = createNode("h3", "");
  heading.append(label);
  const row = createNode("li", className);
  row.append(heading);

  return row;
}

/**
 * Make the row of a course: its code and name, with a checkbox where it can be downloaded,
 * then a tag for each year, or that it has no papers.
 *
 * Parameters:
 *     Mandatory:
 *         - course (string): e.g. "MA1200".
 *         - title (string): Its name; "" when it is not known.
 * Returns:
 *     HTMLElement: The row, not on the page yet.
 */
function drawCourse(course, title) {
  const label = createNode("label", "course__name");
  label.append(createNode("span", "course__code", course), createNode("span", "", title));
  const row = createNode("li", "course");
  if (!papers.has(course)) {
    row.append(label, createNode("p", "course__empty", "No papers"));
    return row;
  }

  if (isLocal) {
    label.prepend(createTick("", nameLists(course)));
  }
  const years = createNode("div", "tags");
  for (const eachList of papers.get(course)) {
    years.append(drawTag(course, eachList));
  }
  row.append(label, years);

  return row;
}

/**
 * Make a tag: a year with papers, and a checkbox where they can be downloaded.
 *
 * Parameters:
 *     Mandatory:
 *         - course (string): e.g. "MA1200".
 *         - list (object): One of its lists in papers.
 * Returns:
 *     HTMLElement: The tag, not on the page yet.
 */
function drawTag(course, list) {
  let tagName = "span";
  if (isLocal) {
    tagName = "label";
  }
  const tag = createNode(tagName, "tag");
  tag.append(createNode("span", "tag__year", list.year));
  tag.style.setProperty("--column", columns.indexOf(list.year) + 1);
  if (isLocal) {
    addTick(tag, `${course} ${list.year}`, nameList(course, list));
  }

  return tag;
}

/**
 * Name one of a course's lists.
 *
 * Parameters:
 *     Mandatory:
 *         - course (string): e.g. "MA1200".
 *         - list (object): One of its lists in papers.
 * Returns:
 *     string: e.g. "MA1200 2024-2025 MA".
 */
function nameList(course, { year, department }) {
  return `${course} ${year} ${department}`;
}

/**
 * Name every list of a course.
 *
 * Parameters:
 *     Mandatory:
 *         - course (string): e.g. "MA1200".
 * Returns:
 *     string[]: As nameList; empty for a course without papers.
 */
function nameLists(course) {
  const names = [];
  for (const eachList of papers.get(course) ?? []) {
    names.push(nameList(course, eachList));
  }

  return names;
}

element["search-form"].addEventListener("submit", submitSearch);
element["clear-button"].addEventListener("click", clearSearch);
element.finder.addEventListener("mousedown", (event) => {
  // A click on a suggestion or button leaves the cursor in the field, and the menu open.
  if (event.target !== element.courses) {
    event.preventDefault();
  }
});
element.courses.addEventListener("click", () => {
  if (element.courses.value === "") {
    showMenu();
  }
});
element.courses.addEventListener("input", () => {
  showFieldError(element.courses, "");
  showMenu();
});
element.courses.addEventListener("keydown", useMenuKey);
element.courses.addEventListener("blur", hideMenu);
addEventListener("pointerdown", (event) => {
  if (!element.access.contains(event.target)) {
    element.access.open = false;
  }
});
element.access.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    element.access.open = false;
    element["access-title"].focus();
  }
});

try {
  localStorage.removeItem(OLD_ACCESS_KEY);
} catch {
  // The browser keeps nothing for sites, so there is nothing to forget.
}
element.updated.textContent = `Library catalogue of ${writeDate(CATALOGUE.updated)}`;
if (CATALOGUE.added.names.length > 0) {
  element["new-button"].textContent = `New papers, ${writeDate(CATALOGUE.added.on)}`;
  element["new-button"].hidden = false;
  element["new-button"].addEventListener("click", showNew);
}
addEventListener("DOMContentLoaded", () => {
  // The scripts that local.mjs adds after this one have run by now.
  const address = new URLSearchParams(location.search);
  if (address.get("courses")) {
    element.courses.value = address.get("courses");
    runSearch();
  } else if (address.get("new") === "1" && CATALOGUE.added.names.length > 0) {
    showNew();
  }
});
