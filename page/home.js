/**
 * Home page for CityU Past Papers: a Liquid Glass search bar over an editorial grid.
 * Typing or picking a suggestion navigates straight to search.html?courses=..., the full
 * finder and downloader. Button motion helpers are shared from motion.js.
 */

"use strict";

// Show enough matches to pick quickly without making the glass panel too tall.
const MAX_SUGGESTIONS = 8;
// College tabs for the JUPAS directory; null codes means every programme sorted by code.
const PROGRAMME_GROUPS = [
  {
    id: "popular",
    label: "Popular",
    codes: [
      "JS1001",
      "JS1002",
      "JS1014",
      "JS1026",
      "JS1061",
      "JS1072",
      "JS1112",
      "JS1201",
      "JS1204",
      "JS1205",
      "JS1206",
      "JS1218",
    ],
  },
  {
    id: "business",
    label: "Business",
    codes: [
      "JS1000",
      "JS1001",
      "JS1002",
      "JS1005",
      "JS1007",
      "JS1012",
      "JS1013",
      "JS1014",
      "JS1017",
      "JS1018",
      "JS1019",
      "JS1026",
      "JS1027",
    ],
  },
  {
    id: "computing",
    label: "Computing",
    codes: ["JS1070", "JS1071", "JS1072", "JS1074", "JS1204", "JS1218", "JS1221"],
  },
  {
    id: "engineering",
    label: "Engineering",
    codes: [
      "JS1050",
      "JS1051",
      "JS1052",
      "JS1053",
      "JS1201",
      "JS1205",
      "JS1207",
      "JS1210",
      "JS1211",
      "JS1216",
      "JS1217",
      "JS1219",
    ],
  },
  { id: "science", label: "Science", codes: ["JS1200", "JS1202", "JS1206", "JS1208"] },
  { id: "law", label: "Law", codes: ["JS1061", "JS1062", "JS1063"] },
  {
    id: "liberal-arts",
    label: "Liberal Arts",
    codes: [
      "JS1102",
      "JS1103",
      "JS1104",
      "JS1106",
      "JS1108",
      "JS1109",
      "JS1111",
      "JS1112",
      "JS1113",
      "JS1120",
      "JS1123",
    ],
  },
  {
    id: "creative-media",
    label: "Creative Media",
    codes: ["JS1040", "JS1041", "JS1042", "JS1043", "JS1044"],
  },
  {
    id: "life-sciences",
    label: "Life Sciences",
    codes: ["JS1300", "JS1801", "JS1805", "JS1806", "JS1807"],
  },
  { id: "all", label: "All", codes: null },
];
// Wait before budding layer droplets out so fast typers never see them flash.
const LAYERS_AFTER_MS = 1400;
// Short pause so droplets begin melting back before the glass expands downward.
const MELT_MS = 91;
// Must match --drop-size and --drop-gap in home.css.
const BAR_HEIGHT = 52;
const DROPLET_WIDTH = 52;
const DROPLET_GAP = 8;
// Minimum typing room kept inside the bar when droplets are separated.
const MIN_BODY_FOR_DROPLETS = 260;
// Grid cells behind the glass search bar for WebGL2 refraction.
const GRID_COLUMNS = 15;
const GRID_ROWS = 7;
// Mark entrance animation done after it finishes so back-navigation does not replay it.
const ENTERED_DELAY_MS = 2200;
// Let a click on a suggestion land before blur closes the panel.
const BLUR_CLOSE_DELAY_MS = 120;
const CODE_PATTERN = /^[A-Z][A-Z0-9]+$/;
const JUPAS_CODE_PATTERN = /^JS\d{4}$/;
const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
// Spring tuning matched to Liquid Glass UI's opening and closing feel.
const OPEN_SPRING = { mass: 4, stiffness: 460, damping: 88 };
const CLOSE_SPRING = { mass: 3, stiffness: 320, damping: 88 };
// WebGL2 clear-glass optics for both light ivory and warm dark themes.
const GLASS_OPTIONS = {
  material: "clear",
  surface: "liquid",
  tint: 0.72,
  blur: 3.5,
  swell: false,
  pull: false,
  restHeight: BAR_HEIGHT,
  droplet: "merged",
  optics: {
    outlineColor: "#141413",
    outlineAlpha: 0.13,
    outlineWidth: 0.85,
    inner: 0.25,
    reflection: 0.25,
    caustic: 0.25,
    rim: 0.85,
    mirror: 0.3,
    saturation: 1.8,
    shadow: 1.65,
    shadowSoftness: 4.1,
    shadowOffset: 1.8,
    shadowFlush: true,
    dark: {
      tint: 0.74,
      tintColor: "#1b1a18",
      outlineColor: "#ffffff",
      outlineAlpha: 0.15,
    },
  },
};

const host = document.getElementById("glass-search-host");
const clip = document.getElementById("glass-search-clip");
const bodyPanel = document.getElementById("glass-search-body");
const searchForm = document.getElementById("home-form");
const searchInput = document.getElementById("home-input");
const completionSlot = document.getElementById("home-completion");
const clearButton = document.getElementById("home-clear");
const layerChip = document.getElementById("home-layer-chip");
const chipsBar = document.getElementById("home-chips");
const suggestionList = document.getElementById("home-list");
const emptyNotice = document.getElementById("home-empty");
const statusMessage = document.getElementById("home-status");
const dropletButtons = [...host.querySelectorAll("[data-glass-drop]")];
const hasNoHover = matchMedia("(hover: none)");

const { papers, allYears, codes, programmeStats } = buildIndex();
let activeLayer = null;
let suggestions = [];
let activeIndex = -1;
let isOpen = false;
let isFocused = false;
let isHovered = false;
let isApart = false;
let isMelting = false;
let restTimer = 0;
let meltTimer = 0;
let heightFrameId = 0;
let releaseDriver = null;
const heightSpring = { x: BAR_HEIGHT, v: 0 };

populateMeta();
drawStageGrid();
const glassController = createGlassController(host);

setTimeout(() => {
  document.documentElement.setAttribute("data-entered", "");
  try {
    sessionStorage.setItem("cityu-home-entered", "1");
  } catch {
    // Storage may be unavailable; the entrance still finishes cleanly for this visit.
  }
}, ENTERED_DELAY_MS);

/**
 * Attach the WebGL2 Liquid Glass engine when available, or return a safe no-op controller.
 *
 * Parameters:
 *     Mandatory:
 *         - targetHost (HTMLElement): The glass search host container.
 * Returns:
 *     object: Controller exposing setDroplet, measure, and destroy.
 */
function createGlassController(targetHost) {
  if (window.LiquidGlass) {
    return window.LiquidGlass.attachGlass(targetHost, GLASS_OPTIONS);
  }

  return {
    setDroplet() {},
    measure() {},
    destroy() {},
  };
}

/**
 * Index catalogue.js and programmes.js into fast lookup structures for search and stats.
 *
 * Returns:
 *     object: papers (Map), allYears (string[]), codes (object[]), and programmeStats (object[]).
 */
function buildIndex() {
  const papersMap = new Map();
  const yearSet = new Set();
  for (const [year, department, coursesText] of CATALOGUE.lists) {
    yearSet.add(year);
    for (const eachCourse of coursesText.split(" ")) {
      if (!papersMap.has(eachCourse)) {
        papersMap.set(eachCourse, []);
      }
      papersMap.get(eachCourse).push({ year, department });
    }
  }
  const yearsSorted = [...yearSet].sort().reverse();

  const titleMap = new Map();
  const programmeList = [];
  const stats = [];
  for (const [code, { title, groups }] of Object.entries(PROGRAMMES)) {
    let courseCount = 0;
    let paperCount = 0;
    for (const eachGroup of Object.values(groups)) {
      for (const [courseCode, courseTitle] of Object.entries(eachGroup)) {
        titleMap.set(courseCode, courseTitle);
        courseCount += 1;
        if (papersMap.has(courseCode)) {
          paperCount += 1;
        }
      }
    }
    const entry = {
      code,
      title,
      years: "",
      courseCount,
      paperCount,
      kind: "programmes",
    };
    programmeList.push(entry);
    stats.push(entry);
  }

  const allCourseCodes = [...new Set([...titleMap.keys(), ...papersMap.keys()])].sort();
  const complete = [];
  const unnamed = [];
  for (const eachCode of allCourseCodes) {
    if (!papersMap.has(eachCode)) {
      continue;
    }
    const lists = papersMap.get(eachCode);
    const firstYear = lists.at(-1).year.split("-")[0];
    const lastYear = lists[0].year.split("-")[1];
    const entry = {
      code: eachCode,
      title: titleMap.get(eachCode) ?? "",
      years: `${firstYear}-${lastYear}`,
      courseCount: 0,
      paperCount: lists.length,
      kind: "courses",
    };
    if (entry.title === "") {
      unnamed.push(entry);
    } else {
      complete.push(entry);
    }
  }

  return {
    papers: papersMap,
    allYears: yearsSorted,
    codes: [...programmeList, ...complete, ...unnamed],
    programmeStats: stats,
  };
}

/**
 * Format an ISO date string in British English for display.
 *
 * Parameters:
 *     Mandatory:
 *         - dateText (string): ISO date such as "2026-12-30".
 * Returns:
 *     string: Formatted date such as "30 December 2026".
 */
function writeDate(dateText) {
  return new Date(dateText).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/**
 * Populate catalogue date, hero eyebrow, summary statistics, and the JUPAS directory.
 */
function populateMeta() {
  const courseTotal = papers.size;
  const programmeTotal = programmeStats.length;
  const firstYear = allYears.at(-1)?.split("-")[0] ?? "1996";
  const lastYear = allYears[0]?.split("-")[1] ?? "2026";

  document.getElementById("home-updated").textContent =
    `Library catalogue of ${writeDate(CATALOGUE.updated)}`;
  if (CATALOGUE.added?.names?.length > 0) {
    const newLink = document.getElementById("home-new");
    newLink.textContent = `New papers, ${writeDate(CATALOGUE.added.on)}`;
    newLink.hidden = false;
  }
  document.getElementById("home-eyebrow").textContent =
    `${courseTotal.toLocaleString("en")} COURSES · ${programmeTotal} JUPAS PROGRAMMES` +
    ` · ${firstYear}–${lastYear}`;
  document.getElementById("stat-courses").textContent = courseTotal.toLocaleString("en");
  document.getElementById("stat-programmes").textContent = String(programmeTotal);
  document.getElementById("stat-years").textContent = `${allYears.length} yrs`;
  document.getElementById("stat-range").textContent = `${firstYear} to ${lastYear}`;

  renderProgrammeDirectory();
}

/**
 * Collect the programme entries belonging to one college tab group.
 *
 * Parameters:
 *     Mandatory:
 *         - group (object): One entry from PROGRAMME_GROUPS.
 *         - statsByCode (Map<string, object>): Programme stat entries keyed by JUPAS code.
 *         - allSorted (object[]): Every programme sorted ascending by code.
 * Returns:
 *     object[]: Matching programme stat objects.
 */
function collectGroupEntries(group, statsByCode, allSorted) {
  if (!group.codes) {
    return allSorted;
  }

  const matched = [];
  for (const eachCode of group.codes) {
    const entry = statsByCode.get(eachCode);
    if (entry) {
      matched.push(entry);
    }
  }

  return matched;
}

/**
 * Build and wire the tabbed JUPAS programme directory grid.
 */
function renderProgrammeDirectory() {
  const tabsBar = document.getElementById("prog-tabs");
  const gridContainer = document.getElementById("prog-grid");
  const statsByCode = new Map();
  for (const eachEntry of programmeStats) {
    statsByCode.set(eachEntry.code, eachEntry);
  }
  const allSorted = [...programmeStats].sort((firstEntry, secondEntry) =>
    firstEntry.code.localeCompare(secondEntry.code),
  );
  let activeGroupId = "popular";

  /**
   * Render the grid cells and update selected state for the active college tab.
   */
  function drawGrid() {
    let activeGroup = PROGRAMME_GROUPS[0];
    for (const eachGroup of PROGRAMME_GROUPS) {
      if (eachGroup.id === activeGroupId) {
        activeGroup = eachGroup;
        break;
      }
    }
    const cells = [];
    for (const eachEntry of collectGroupEntries(activeGroup, statsByCode, allSorted)) {
      cells.push(makeProgrammeCell(eachEntry));
    }
    gridContainer.replaceChildren(...cells);

    for (const eachTab of tabsBar.children) {
      const isSelected = eachTab.dataset.group === activeGroup.id;
      eachTab.setAttribute("aria-selected", String(isSelected));
      if (isSelected) {
        eachTab.tabIndex = 0;
      } else {
        eachTab.tabIndex = -1;
      }
    }
  }

  const tabButtons = [];
  for (const [groupIndex, eachGroup] of PROGRAMME_GROUPS.entries()) {
    const groupCount = collectGroupEntries(eachGroup, statsByCode, allSorted).length;
    const tabButton = document.createElement("button");
    tabButton.type = "button";
    tabButton.className = "prog-tab";
    tabButton.setAttribute("role", "tab");
    tabButton.dataset.group = eachGroup.id;
    const countSpan = document.createElement("span");
    countSpan.className = "prog-tab__n";
    countSpan.textContent = String(groupCount);
    tabButton.append(document.createTextNode(eachGroup.label), countSpan);
    wireButtonMotion(tabButton);
    tabButton.addEventListener("click", () => {
      activeGroupId = eachGroup.id;
      drawGrid();
    });
    tabButton.addEventListener("keydown", (event) => {
      let nextIndex = -1;
      if (event.key === "ArrowRight") {
        nextIndex = (groupIndex + 1) % PROGRAMME_GROUPS.length;
      } else if (event.key === "ArrowLeft") {
        nextIndex = (groupIndex - 1 + PROGRAMME_GROUPS.length) % PROGRAMME_GROUPS.length;
      }
      if (nextIndex < 0) {
        return;
      }
      event.preventDefault();
      activeGroupId = PROGRAMME_GROUPS[nextIndex].id;
      drawGrid();
      tabsBar.children[nextIndex].focus();
    });
    tabButtons.push(tabButton);
  }
  tabsBar.replaceChildren(...tabButtons);
  drawGrid();
}

/**
 * Create the compact document icon shown beside a programme's paper count.
 *
 * Returns:
 *     SVGElement: Inline 16x16 document icon.
 */
function createPaperIcon() {
  const icon = document.createElementNS(SVG_NAMESPACE, "svg");
  icon.setAttribute("viewBox", "0 0 16 16");
  icon.setAttribute("fill", "none");
  icon.setAttribute("stroke", "currentColor");
  icon.setAttribute("stroke-width", "1.5");
  icon.setAttribute("stroke-linecap", "round");
  icon.setAttribute("stroke-linejoin", "round");
  icon.setAttribute("aria-hidden", "true");
  const bodyPath = document.createElementNS(SVG_NAMESPACE, "path");
  bodyPath.setAttribute(
    "d",
    "M9.5 2H4.5A1.5 1.5 0 0 0 3 3.5v9A1.5 1.5 0 0 0 4.5 14h7a1.5 1.5 0 0 0 1.5-1.5V5.5L9.5 2Z",
  );
  const foldPath = document.createElementNS(SVG_NAMESPACE, "path");
  foldPath.setAttribute("d", "M9.5 2v3.5H13");
  icon.append(bodyPath, foldPath);

  return icon;
}

/**
 * Build one grid cell linking a JUPAS programme to the finder page.
 *
 * Parameters:
 *     Mandatory:
 *         - entry (object): Programme stat with code, title, courseCount, and paperCount.
 * Returns:
 *     HTMLLIElement: Grid list item ready for insertion.
 */
function makeProgrammeCell({ code, title, courseCount, paperCount }) {
  const listItem = document.createElement("li");
  listItem.className = "prog-cell";
  const link = document.createElement("a");
  link.href = `search.html?${new URLSearchParams({ courses: code })}`;

  const topRow = document.createElement("div");
  topRow.className = "prog-cell__top";
  const codeSpan = document.createElement("span");
  codeSpan.className = "prog-cell__code";
  codeSpan.textContent = code;
  const metaSpan = document.createElement("span");

  if (paperCount > 0) {
    link.title = `${code} ${title} — ${paperCount} of ${courseCount} courses have past papers`;
    metaSpan.className = "prog-cell__meta";
    metaSpan.setAttribute("aria-label", `${paperCount} courses with papers`);
    metaSpan.append(createPaperIcon(), document.createTextNode(String(paperCount)));
  } else {
    link.title = `${code} ${title} — no past papers in catalogue`;
    metaSpan.className = "prog-cell__meta prog-cell__meta--empty";
    metaSpan.setAttribute("aria-label", "No courses with papers");
    metaSpan.append(document.createTextNode("—"));
  }

  const arrowSpan = document.createElement("span");
  arrowSpan.className = "prog-cell__arrow";
  arrowSpan.setAttribute("aria-hidden", "true");
  arrowSpan.textContent = "→";
  metaSpan.append(arrowSpan);
  topRow.append(codeSpan, metaSpan);

  const titleSpan = document.createElement("span");
  titleSpan.className = "prog-cell__title";
  titleSpan.textContent = title;
  link.append(topRow, titleSpan);
  listItem.append(link);

  return listItem;
}

/**
 * Populate the radial-fading grid behind the hero search bar for WebGL2 refraction.
 */
function drawStageGrid() {
  const grid = document.getElementById("stage-grid");
  const fragment = document.createDocumentFragment();
  for (let rowIndex = 0; rowIndex < GRID_ROWS; rowIndex += 1) {
    for (let columnIndex = 0; columnIndex < GRID_COLUMNS; columnIndex += 1) {
      const distance = Math.hypot(
        (columnIndex - (GRID_COLUMNS - 1) / 2) / (GRID_COLUMNS / 2),
        (rowIndex - (GRID_ROWS - 1) / 2) / (GRID_ROWS / 2),
      );
      const opacity = Math.min(1, Math.max(0, (1 - distance) / 0.48));
      const cell = document.createElement("span");
      cell.style.opacity = opacity.toFixed(3);
      fragment.append(cell);
    }
  }
  grid.replaceChildren(fragment);
}

/**
 * Normalize user input to ASCII upper-case codes, including full-width IME characters.
 *
 * Parameters:
 *     Mandatory:
 *         - text (string): Raw search input.
 * Returns:
 *     string: Trimmed upper-case ASCII text.
 */
function writeCode(text) {
  return text.normalize("NFKC").trim().toUpperCase();
}

/**
 * Check whether a programme or course title starts words matching every query token.
 *
 * Parameters:
 *     Mandatory:
 *         - title (string): Course or programme title.
 *         - words (string[]): Upper-case search words.
 * Returns:
 *     boolean: True when every word matches a word boundary.
 */
function hasWords(title, words) {
  const normalizedName = ` ${title.toUpperCase().replace(/[^A-Z0-9]+/g, " ")}`;
  for (const eachWord of words) {
    if (!normalizedName.includes(` ${eachWord}`)) {
      return false;
    }
  }

  return true;
}

/**
 * Find up to MAX_SUGGESTIONS matching programmes and courses for the current input.
 *
 * Parameters:
 *     Mandatory:
 *         - rawText (string): Current search field value.
 *         - layerFilter (string | null): Optional filter ("programmes" or "courses").
 * Returns:
 *     object: items (object[]), hasProgrammes (boolean), and hasCourses (boolean).
 */
function findMatches(rawText, layerFilter) {
  const typed = writeCode(rawText);
  const words = typed.match(/[A-Z0-9]+/g) ?? [];
  const byCode = [];
  const byName = [];
  let courseHits = 0;
  let programmeHits = 0;

  for (const eachItem of codes) {
    if (layerFilter && eachItem.kind !== layerFilter) {
      continue;
    }
    if (typed === "" && !layerFilter && eachItem.kind !== "programmes") {
      continue;
    }
    const codeMatches = typed === "" || eachItem.code.startsWith(typed) || typed === "*";
    if (codeMatches) {
      byCode.push(eachItem);
      if (eachItem.kind === "programmes") {
        programmeHits += 1;
      } else {
        courseHits += 1;
      }
      continue;
    }
    if (words.length > 0 && hasWords(eachItem.title, words)) {
      byName.push(eachItem);
      if (eachItem.kind === "programmes") {
        programmeHits += 1;
      } else {
        courseHits += 1;
      }
    }
  }

  byCode.sort(
    (firstItem, secondItem) =>
      Number(secondItem.code === typed) - Number(firstItem.code === typed),
  );
  const firstWord = words[0] ?? "";
  byName.sort(
    (firstItem, secondItem) =>
      Number(!firstItem.title.toUpperCase().startsWith(firstWord)) -
        Number(!secondItem.title.toUpperCase().startsWith(firstWord)) ||
      firstItem.title.length - secondItem.title.length,
  );

  const found = [];
  let hasCourseCodeMatch = false;
  for (const eachCodeItem of byCode) {
    if (eachCodeItem.kind === "courses") {
      hasCourseCodeMatch = true;
      break;
    }
  }
  if (typed === "*") {
    found.push({
      code: "*",
      title: "Every course in the library",
      note: `${papers.size.toLocaleString("en")} courses`,
      kind: "courses",
      isEvery: true,
    });
  } else if (
    typed.length > 1 &&
    layerFilter !== "programmes" &&
    courseHits > 1 &&
    hasCourseCodeMatch &&
    byCode[0]?.code !== typed
  ) {
    found.push({
      code: typed,
      title: `Every course starting with ${typed}`,
      note: `${courseHits} courses`,
      kind: "courses",
      isEvery: true,
    });
  }

  if (typed !== "*") {
    for (const eachItem of [...byCode, ...byName]) {
      let noteText = eachItem.years;
      if (eachItem.kind === "programmes") {
        noteText = `${eachItem.courseCount} courses`;
      }
      found.push({
        code: eachItem.code,
        title: eachItem.title,
        note: noteText,
        kind: eachItem.kind,
        isEvery: false,
      });
    }
  }

  return {
    items: found.slice(0, MAX_SUGGESTIONS),
    hasProgrammes: programmeHits > 0,
    hasCourses: courseHits > 0,
  };
}

/**
 * Determine whether the search bar is wide enough and pointer-capable for budding droplets.
 *
 * Returns:
 *     boolean: True when droplets can separate cleanly beside the typing area.
 */
function canShowDroplets() {
  const neededWidth = dropletButtons.length * (DROPLET_WIDTH + DROPLET_GAP);
  return !hasNoHover.matches && host.offsetWidth - MIN_BODY_FOR_DROPLETS >= neededWidth;
}

/**
 * Schedule or cancel the budding droplets depending on focus, hover, and empty state.
 */
function syncDroplets() {
  const isEmpty = searchInput.value === "" && activeLayer === null;
  const shouldWait = (isFocused || isHovered) && isEmpty && canShowDroplets();
  if (!shouldWait) {
    clearTimeout(restTimer);
    restTimer = 0;
    if (!isApart) {
      return;
    }
    isApart = false;
    host.dataset.apart = "false";
    glassController.setDroplet("merged");
    for (const eachDroplet of dropletButtons) {
      eachDroplet.tabIndex = -1;
    }
    isMelting = true;
    clearTimeout(meltTimer);
    meltTimer = setTimeout(() => {
      isMelting = false;
      animateHeight();
    }, MELT_MS);
    return;
  }

  if (isApart || restTimer) {
    return;
  }
  restTimer = setTimeout(() => {
    restTimer = 0;
    const stillIdle =
      (isFocused || isHovered) &&
      searchInput.value === "" &&
      activeLayer === null &&
      canShowDroplets();
    if (!stillIdle) {
      return;
    }
    isApart = true;
    host.dataset.apart = "true";
    glassController.setDroplet("apart");
    for (const eachDroplet of dropletButtons) {
      eachDroplet.tabIndex = 0;
    }
  }, LAYERS_AFTER_MS);
}

/**
 * Narrow the search to one layer, clear the layer, or jump to all courses.
 *
 * Parameters:
 *     Mandatory:
 *         - layer (string | null): "programmes", "courses", "all", or null.
 */
function setLayer(layer) {
  if (layer === "all") {
    navigateTo("*");
    return;
  }

  activeLayer = layer;
  if (layer) {
    layerChip.hidden = false;
    if (layer === "programmes") {
      layerChip.textContent = "Programmes ×";
    } else {
      layerChip.textContent = "Courses ×";
    }
    layerChip.setAttribute("aria-label", `Remove ${layer} filter`);
  } else {
    layerChip.hidden = true;
    layerChip.textContent = "";
  }
  syncDroplets();
  updateResults();
  searchInput.focus();
}

/**
 * Display the grey inline Tab completion hint when the highlighted code extends the query.
 */
function updateCompletion() {
  const rawValue = searchInput.value;
  if (!rawValue || rawValue.includes(",") || activeIndex < 0 || !suggestions[activeIndex]) {
    completionSlot.textContent = "";
    return;
  }

  const topSuggestion = suggestions[activeIndex];
  const typed = writeCode(rawValue);
  if (
    topSuggestion.isEvery ||
    topSuggestion.code.length <= typed.length ||
    !topSuggestion.code.startsWith(typed)
  ) {
    completionSlot.textContent = "";
    return;
  }

  const typedSpan = document.createElement("span");
  typedSpan.className = "ghost-hide";
  typedSpan.textContent = rawValue;
  const restSpan = document.createElement("span");
  restSpan.className = "ghost-rest";
  restSpan.textContent = topSuggestion.code.slice(typed.length);
  const tagSpan = document.createElement("span");
  tagSpan.className = "ghost-tag";
  if (topSuggestion.kind === "programmes") {
    tagSpan.textContent = "Tab · JUPAS";
  } else {
    tagSpan.textContent = "Tab · Course";
  }
  completionSlot.replaceChildren(typedSpan, restSpan, tagSpan);
}

/**
 * Render the matching suggestion rows and optional layer filter chips inside the glass bar.
 */
function drawSuggestions() {
  const rawValue = searchInput.value;
  clearButton.hidden = rawValue === "" && activeLayer === null;
  statusMessage.textContent = "";

  const shouldOpen = rawValue.trim() !== "" || activeLayer !== null;
  if (!shouldOpen) {
    suggestions = [];
    activeIndex = -1;
    suggestionList.replaceChildren();
    chipsBar.hidden = true;
    emptyNotice.hidden = true;
    completionSlot.textContent = "";
    setOpen(false);
    return;
  }

  const { items, hasProgrammes, hasCourses } = findMatches(rawValue, activeLayer);
  suggestions = items;
  if (items.length > 0) {
    activeIndex = 0;
  } else {
    activeIndex = -1;
  }

  if (!activeLayer && hasProgrammes && hasCourses) {
    chipsBar.hidden = false;
    const programmeChip = document.createElement("button");
    programmeChip.type = "button";
    programmeChip.textContent = "Programmes";
    wireButtonMotion(programmeChip);
    programmeChip.addEventListener("click", () => setLayer("programmes"));
    const courseChip = document.createElement("button");
    courseChip.type = "button";
    courseChip.textContent = "Courses";
    wireButtonMotion(courseChip);
    courseChip.addEventListener("click", () => setLayer("courses"));
    chipsBar.replaceChildren(programmeChip, courseChip);
  } else {
    chipsBar.hidden = true;
    chipsBar.replaceChildren();
  }

  if (items.length === 0) {
    suggestionList.replaceChildren();
    emptyNotice.hidden = false;
    emptyNotice.textContent = `No matches for "${rawValue.trim()}". Try MA1200, calculus, or JS1204.`;
  } else {
    emptyNotice.hidden = true;
    const rowNodes = [];
    for (const [rowIndex, eachItem] of items.entries()) {
      const listItem = document.createElement("li");
      listItem.className = "gsearch__row";
      listItem.id = `home-opt-${rowIndex}`;
      listItem.setAttribute("role", "option");
      listItem.setAttribute("aria-selected", String(rowIndex === activeIndex));
      const codeSpan = document.createElement("span");
      codeSpan.className = "gsearch__row-code";
      codeSpan.textContent = eachItem.code;
      const titleSpan = document.createElement("span");
      titleSpan.className = "gsearch__row-title";
      titleSpan.textContent = eachItem.title;
      const noteSpan = document.createElement("span");
      noteSpan.className = "gsearch__row-note";
      noteSpan.textContent = eachItem.note;
      listItem.append(codeSpan, titleSpan, noteSpan);
      listItem.addEventListener("pointerenter", () => {
        activeIndex = rowIndex;
        highlightRow();
        updateCompletion();
      });
      listItem.addEventListener("mousedown", (event) => event.preventDefault());
      listItem.addEventListener("click", () => navigateTo(eachItem.code));
      rowNodes.push(listItem);
    }
    suggestionList.replaceChildren(...rowNodes);
  }

  updateCompletion();
  setOpen(true);
}

/**
 * Redraw suggestion rows and spring the glass bar to its new height.
 */
function updateResults() {
  drawSuggestions();
  animateHeight();
}

/**
 * Keep aria-selected, aria-activedescendant, and scroll position synced with activeIndex.
 */
function highlightRow() {
  const rows = [...suggestionList.children];
  for (const [rowIndex, eachRow] of rows.entries()) {
    eachRow.setAttribute("aria-selected", String(rowIndex === activeIndex));
  }
  if (activeIndex >= 0 && rows[activeIndex]) {
    rows[activeIndex].scrollIntoView({ block: "nearest" });
    searchInput.setAttribute("aria-activedescendant", rows[activeIndex].id);
    return;
  }

  searchInput.removeAttribute("aria-activedescendant");
}

/**
 * Update open/closed ARIA and styling state on the glass search bar.
 *
 * Parameters:
 *     Mandatory:
 *         - nextOpen (boolean): Whether suggestions are currently shown.
 */
function setOpen(nextOpen) {
  isOpen = nextOpen;
  if (nextOpen) {
    host.dataset.state = "open";
  } else {
    host.dataset.state = "closed";
  }
  searchInput.setAttribute("aria-expanded", String(nextOpen));
  if (!nextOpen) {
    searchInput.removeAttribute("aria-activedescendant");
  }
}

/**
 * Spring-animate the glass host height to fit the open suggestion body.
 */
function animateHeight() {
  let targetHeight = BAR_HEIGHT;
  if (isOpen && !isMelting) {
    targetHeight = BAR_HEIGHT + bodyPanel.offsetHeight;
  }

  /**
   * Snap directly to the target height and notify WebGL2 glass to re-measure.
   */
  function land() {
    heightSpring.x = targetHeight;
    heightSpring.v = 0;
    host.style.height = `${targetHeight}px`;
    clip.style.height = `${targetHeight}px`;
    host.dispatchEvent(new Event("glass-measure"));
  }

  if (releaseDriver) {
    releaseDriver();
    releaseDriver = null;
  }
  cancelAnimationFrame(heightFrameId);
  heightFrameId = 0;

  if (lessMotion.matches || !window.LiquidGlass?.stepSpring) {
    land();
    return;
  }

  const { stepSpring, getGlassEngine } = window.LiquidGlass;
  let springConfig = CLOSE_SPRING;
  if (isOpen) {
    springConfig = OPEN_SPRING;
  }
  const omega = Math.sqrt(springConfig.stiffness / springConfig.mass);
  const zeta =
    springConfig.damping / (2 * Math.sqrt(springConfig.stiffness * springConfig.mass));

  /**
   * Advance the height spring by one frame and update the clip mask one frame behind.
   *
   * Parameters:
   *     Mandatory:
   *         - deltaSeconds (number): Elapsed frame time in seconds.
   * Returns:
   *     boolean: True while the spring is still moving.
   */
  function advance(deltaSeconds) {
    const isMoving = stepSpring(
      heightSpring,
      targetHeight,
      { omega, zeta },
      Math.min(deltaSeconds, 1 / 30),
    );
    clip.style.height = host.style.height;
    host.style.height = `${Math.max(BAR_HEIGHT * 0.9, heightSpring.x).toFixed(2)}px`;
    host.dispatchEvent(new Event("glass-measure"));
    if (!isMoving) {
      land();
    }

    return isMoving;
  }

  const engine = getGlassEngine();
  if (engine) {
    let isAlive = true;
    const stopDriver = engine.drive((deltaSeconds) => isAlive && advance(deltaSeconds));
    releaseDriver = () => {
      isAlive = false;
      stopDriver();
    };
    return;
  }

  let previousTime = 0;
  function tick(now) {
    let deltaSeconds = 1 / 60;
    if (previousTime !== 0) {
      deltaSeconds = (now - previousTime) / 1000;
    }
    previousTime = now;
    if (advance(deltaSeconds)) {
      heightFrameId = requestAnimationFrame(tick);
    }
  }
  heightFrameId = requestAnimationFrame(tick);
}

/**
 * Open the finder page for the given courses query string.
 *
 * Parameters:
 *     Mandatory:
 *         - coursesParam (string): e.g. "MA1200", "JS1204", or "*".
 */
function navigateTo(coursesParam) {
  location.href = `search.html?${new URLSearchParams({ courses: coursesParam })}`;
}

/**
 * Show an error message and briefly shake the search bar when motion is enabled.
 *
 * Parameters:
 *     Mandatory:
 *         - message (string): User-facing error description.
 */
function shakeError(message) {
  statusMessage.textContent = message;
  if (lessMotion.matches) {
    return;
  }

  searchForm.animate(
    [
      { translate: "0 0" },
      { translate: "-6px 0" },
      { translate: "6px 0" },
      { translate: "-3px 0" },
      { translate: "3px 0" },
      { translate: "0 0" },
    ],
    { duration: 320, easing: "cubic-bezier(0.23, 1, 0.32, 1)" },
  );
}

/**
 * Validate and submit the search bar, navigating to search.html with the resolved query.
 *
 * Parameters:
 *     Mandatory:
 *         - event (SubmitEvent): Form submit event.
 */
function handleSubmit(event) {
  event.preventDefault();
  const rawValue = searchInput.value.trim();
  if (!rawValue) {
    shakeError(
      "Enter a course code (MA1200), a subject name (calculus), or a JUPAS code (JS1204).",
    );
    searchInput.focus();
    return;
  }

  if (!rawValue.includes(",") && activeIndex >= 0 && suggestions[activeIndex]) {
    navigateTo(suggestions[activeIndex].code);
    return;
  }

  const tokens = [...new Set(writeCode(rawValue).match(/[^\s,、;]+/g) ?? [])];
  let allValidCodes = tokens.length > 0;
  for (const eachToken of tokens) {
    if (eachToken === "*") {
      continue;
    }
    if (JUPAS_CODE_PATTERN.test(eachToken)) {
      if (!(eachToken in PROGRAMMES)) {
        allValidCodes = false;
        break;
      }
      continue;
    }
    if (!CODE_PATTERN.test(eachToken)) {
      allValidCodes = false;
      break;
    }
  }
  if (allValidCodes) {
    navigateTo(tokens.join(","));
    return;
  }

  const { items } = findMatches(rawValue, activeLayer);
  if (items.length > 0) {
    navigateTo(items[0].code);
    return;
  }

  shakeError(`No matches for "${rawValue}". Try MA1200, calculus, JS1204, or *.`);
}

searchInput.addEventListener("input", () => {
  syncDroplets();
  updateResults();
});
searchInput.addEventListener("focus", () => {
  isFocused = true;
  syncDroplets();
});
searchInput.addEventListener("blur", () => {
  setTimeout(() => {
    if (host.contains(document.activeElement)) {
      return;
    }
    isFocused = false;
    syncDroplets();
    setOpen(false);
    animateHeight();
  }, BLUR_CLOSE_DELAY_MS);
});
host.addEventListener("pointerenter", (event) => {
  if (event.pointerType !== "mouse") {
    return;
  }
  isHovered = true;
  syncDroplets();
});
host.addEventListener("pointerleave", () => {
  isHovered = false;
  syncDroplets();
});
host.addEventListener("mousedown", (event) => {
  if (event.target.closest("button, input, [role='option']")) {
    return;
  }
  event.preventDefault();
  searchInput.focus();
});
searchInput.addEventListener("keydown", (event) => {
  if (event.key === "ArrowDown" && suggestions.length > 0) {
    event.preventDefault();
    activeIndex = (activeIndex + 1) % suggestions.length;
    highlightRow();
    updateCompletion();
    return;
  }
  if (event.key === "ArrowUp" && suggestions.length > 0) {
    event.preventDefault();
    activeIndex = (activeIndex - 1 + suggestions.length) % suggestions.length;
    highlightRow();
    updateCompletion();
    return;
  }
  const atEnd = searchInput.selectionStart === searchInput.value.length;
  if ((event.key === "Tab" && !event.shiftKey) || (event.key === "ArrowRight" && atEnd)) {
    const topSuggestion = suggestions[activeIndex];
    const typed = writeCode(searchInput.value);
    if (
      topSuggestion &&
      !topSuggestion.isEvery &&
      topSuggestion.code.startsWith(typed) &&
      topSuggestion.code.length > typed.length
    ) {
      event.preventDefault();
      searchInput.value = topSuggestion.code;
      updateResults();
    }
    return;
  }
  if (event.key === "Backspace" && searchInput.value === "" && activeLayer) {
    event.preventDefault();
    setLayer(null);
    return;
  }
  if (event.key !== "Escape") {
    return;
  }
  if (searchInput.value !== "") {
    searchInput.value = "";
  } else if (activeLayer) {
    setLayer(null);
    return;
  }
  syncDroplets();
  updateResults();
});

clearButton.addEventListener("click", () => {
  searchInput.value = "";
  setLayer(null);
  searchInput.focus();
});
layerChip.addEventListener("click", () => setLayer(null));
for (const eachDroplet of dropletButtons) {
  eachDroplet.addEventListener("click", () => setLayer(eachDroplet.dataset.layer));
}
searchForm.addEventListener("submit", handleSubmit);
addEventListener("resize", () => syncDroplets());
