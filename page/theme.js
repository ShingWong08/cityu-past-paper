/**
 * Shared light / dark theme controller for index.html and search.html.
 * Swaps themes instantly without smearing CSS color transitions (adapted from Liquid Glass UI),
 * avoiding heavy full-viewport View Transition captures and blur filters.
 */

"use strict";

// Storage key shared between index.html and search.html so the choice follows navigation.
const THEME_KEY = "cityu-theme";
// Browser chrome colors matching --color-paper in light and dark themes.
const THEME_COLORS = {
  light: "#faf9f5",
  dark: "#11100f",
};
const systemDark = matchMedia("(prefers-color-scheme: dark)");
let pendingSwap = null;

/**
 * Read the current theme from the document root attribute.
 *
 * Returns:
 *     string: "dark" or "light".
 */
function readTheme() {
  if (document.documentElement.getAttribute("data-theme") === "dark") {
    return "dark";
  }

  return "light";
}

/**
 * Keep the toggle button's accessible label, tooltip, and pressed state in sync.
 *
 * Parameters:
 *     Mandatory:
 *         - button (HTMLButtonElement | null): The theme toggle button.
 *         - theme (string): "light" or "dark".
 */
function syncThemeToggle(button, theme) {
  if (!button) {
    return;
  }

  const isDark = theme === "dark";
  let label = "Switch to dark theme";
  if (isDark) {
    label = "Switch to light theme";
  }
  button.setAttribute("aria-label", label);
  button.setAttribute("title", label);
  button.setAttribute("aria-pressed", String(isDark));
}

/**
 * Apply a theme immediately without smearing existing CSS color transitions.
 *
 * Parameters:
 *     Mandatory:
 *         - theme (string): "light" or "dark".
 *     Optional:
 *         - persist (boolean): Whether to save the choice in localStorage.
 *     Default:
 *         - persist: true
 */
function applyTheme(theme, persist = true) {
  let nextTheme = "light";
  if (theme === "dark") {
    nextTheme = "dark";
  }
  document.documentElement.setAttribute("data-theme", nextTheme);
  document.documentElement.style.colorScheme = nextTheme;
  for (const eachMeta of document.querySelectorAll('meta[name="theme-color"]')) {
    eachMeta.setAttribute("content", THEME_COLORS[nextTheme]);
  }
  if (persist) {
    try {
      localStorage.setItem(THEME_KEY, nextTheme);
    } catch {
      // Storage may be blocked in private contexts; the switch still works for this visit.
    }
  }
  syncThemeToggle(document.getElementById("theme-toggle"), nextTheme);

  // Finish color transitions started by the swap on the next frame so surfaces snap cleanly
  // (adapted from Liquid Glass UI), while keeping the toggle's icon-swap and spring alive.
  if (pendingSwap) {
    pendingSwap.disconnect();
    pendingSwap = null;
  }
  const swapObserver = new ResizeObserver(() => {
    swapObserver.disconnect();
    if (pendingSwap === swapObserver) {
      pendingSwap = null;
    }
    for (const eachAnimation of document.getAnimations()) {
      if (!(eachAnimation instanceof CSSTransition)) {
        continue;
      }
      const target = eachAnimation.effect?.target;
      if (target instanceof Element && target.closest(".theme-toggle")) {
        continue;
      }
      eachAnimation.finish();
    }
  });
  pendingSwap = swapObserver;
  swapObserver.observe(document.documentElement);

  // Re-measure WebGL2 glass hosts so dark/light tint and rim optics update on the same frame.
  for (const eachHost of document.querySelectorAll("[data-glass-host]")) {
    eachHost.dispatchEvent(new Event("glass-measure"));
  }
}

/**
 * Toggle between light and dark theme immediately.
 */
function toggleTheme() {
  if (readTheme() === "dark") {
    applyTheme("light");
    return;
  }

  applyTheme("dark");
}

const themeToggleButton = document.getElementById("theme-toggle");
syncThemeToggle(themeToggleButton, readTheme());
if (themeToggleButton) {
  themeToggleButton.addEventListener("click", toggleTheme);
}

addEventListener("storage", (event) => {
  if (event.key === THEME_KEY && (event.newValue === "light" || event.newValue === "dark")) {
    applyTheme(event.newValue, false);
  }
});

systemDark.addEventListener("change", (event) => {
  let stored = null;
  try {
    stored = localStorage.getItem(THEME_KEY);
  } catch {
    stored = null;
  }
  if (stored === "light" || stored === "dark") {
    return;
  }

  if (event.matches) {
    applyTheme("dark", false);
    return;
  }

  applyTheme("light", false);
});
