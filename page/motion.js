/**
 * How the page moves. What only needs a state (hover, press, open) is in style.css, on the
 * springs there; here is what needs a size, a place or the text from before. The springs
 * and the ideas come from Liquid Glass UI (https://github.com/bilalgursen/liquid-glass,
 * MIT), played with paper and ink in place of glass. With "reduce motion" on, nothing here
 * moves.
 */

"use strict";

const lessMotion = matchMedia("(prefers-reduced-motion: reduce)");
// Quick at first, then settling: the same curve as --ease-out in style.css.
const EASE_OUT = "cubic-bezier(0.16, 1, 0.3, 1)";
// About a screenful: what is further down is there already when it is scrolled to.
const MOVING_ROWS = 12;
const MOVING_TAGS = 12;
// The furthest a button follows the pointer, in pixels, and how soon it holds back.
const PULL_REACH = 10;
const PULL_RESISTANCE = 0.55;

/**
 * Play an animation, unless the user asked for less motion.
 *
 * Parameters:
 *     Mandatory:
 *         - node (HTMLElement): What moves.
 *         - frames (object[]): As Element.animate takes them; {} is the node as it is.
 *         - duration (number): In milliseconds.
 *     Optional:
 *         - delay (number): In milliseconds; the first frame shows meanwhile.
 *     Default:
 *         - delay: 0
 */
function play(node, frames, duration, delay = 0) {
  if (!lessMotion.matches) {
    node.animate(frames, { duration, delay, easing: EASE_OUT, fill: "backwards" });
  }
}

/**
 * Let a menu grow from the height it had to the one it has now.
 *
 * Parameters:
 *     Mandatory:
 *         - menu (HTMLElement): With its new content in it.
 *         - before (number): Its height before, in pixels; 0 when it was closed.
 */
function growMenu(menu, before) {
  // One that is still growing would give its height on the way.
  for (const eachAnimation of menu.getAnimations()) {
    eachAnimation.cancel();
  }
  const after = menu.offsetHeight;
  if (before !== after) {
    play(menu, [{ height: `${before}px` }, { height: `${after}px` }], 420);
  }
}

/**
 * Bring in the rows of a list from the top, and deal the tags of each like cards.
 *
 * Parameters:
 *     Mandatory:
 *         - list (HTMLElement): The rows are its children.
 */
function dealRows(list) {
  for (const [rowIndex, row] of [...list.children].slice(0, MOVING_ROWS).entries()) {
    const delay = rowIndex * 35;
    play(row, [{ opacity: 0, translate: "0 0.75rem" }, {}], 480, delay);
    const tags = [...row.querySelectorAll(".tag")].slice(0, MOVING_TAGS);
    for (const [tagIndex, tag] of tags.entries()) {
      const tagDelay = delay + tagIndex * 24;
      play(tag, [{ opacity: 0, translate: "-1.75rem 0" }, {}], 520, tagDelay);
    }
  }
}

/**
 * Write a text whose numbers roll to their new value: up for more, down for less.
 *
 * Parameters:
 *     Mandatory:
 *         - node (HTMLElement): Where the text goes.
 *         - text (string): e.g. "9 years of 1 course.".
 */
function rollText(node, text) {
  if (node.textContent === text) {
    return;
  }
  // The numbers are the parts with an odd index.
  const pattern = /(\d[\d,]*)/;
  const partsBefore = node.textContent.split(pattern);
  node.replaceChildren();
  for (const [index, part] of text.split(pattern).entries()) {
    if (index % 2 === 0) {
      node.append(part);
      continue;
    }
    const number = document.createElement("span");
    number.className = "roll";
    number.textContent = part;
    node.append(number);
    const before = partsBefore[index] ?? part;
    if (before !== part) {
      const isMore = readNumber(part) > readNumber(before);
      let from = "0 -70%";
      if (isMore) {
        from = "0 70%";
      }
      play(number, [{ opacity: 0, translate: from, filter: "blur(3px)" }, {}], 360);
    }
  }
}

/**
 * Read a number as rollText finds it.
 *
 * Parameters:
 *     Mandatory:
 *         - text (string): e.g. "1,204".
 * Returns:
 *     number: e.g. 1204.
 */
function readNumber(text) {
  return Number(text.replaceAll(",", ""));
}

/**
 * Change what a button says, each letter clearing out of a blur after the one before.
 *
 * Parameters:
 *     Mandatory:
 *         - button (HTMLElement): The button.
 *         - text (string): e.g. "Stop".
 */
function swapLabel(button, text) {
  if (button.textContent === text) {
    return;
  }
  button.replaceChildren();
  for (const [index, letter] of [...text].entries()) {
    const span = document.createElement("span");
    span.textContent = letter;
    button.append(span);
    play(span, [{ opacity: 0, filter: "blur(8px)" }, {}], 400, index * 20);
  }
}

/**
 * Shake a field whose text cannot be used, and let the message under it drop in.
 *
 * Parameters:
 *     Mandatory:
 *         - field (HTMLElement): What shakes.
 *         - message (HTMLElement): What says why.
 */
function shakeField(field, message) {
  const steps = [];
  for (const eachOffset of [0, -5, 5, -3, 3, 0]) {
    steps.push({ translate: `${eachOffset}px 0` });
  }
  play(field, steps, 320);
  play(message, [{ opacity: 0, translate: "0 -0.5rem", filter: "blur(4px)" }, {}], 420);
}

/**
 * Let the magnifying glass look around once, as a search starts.
 *
 * Parameters:
 *     Mandatory:
 *         - icon (SVGElement): The magnifying glass.
 */
function lookAround(icon) {
  play(
    icon,
    [
      {},
      { translate: "3px -2px", rotate: "14deg" },
      { translate: "-2px 2px", rotate: "-12deg" },
      {},
    ],
    620,
  );
}

/**
 * Note where the pointer crosses a button's edge or presses it: its ink spreads from there,
 * and goes back there.
 *
 * Parameters:
 *     Mandatory:
 *         - event (PointerEvent): From the button.
 */
function placeInk({ currentTarget: button, clientX, clientY }) {
  const { left, top } = button.getBoundingClientRect();
  button.style.setProperty("--ink-x", `${clientX - left}px`);
  button.style.setProperty("--ink-y", `${clientY - top}px`);
}

/**
 * Let a pressed button follow the pointer a little way, until it is let go and springs
 * back.
 *
 * Parameters:
 *     Mandatory:
 *         - event (PointerEvent): The press, on the button.
 */
function pullButton({ currentTarget: button, clientX: startX, clientY: startY }) {
  if (lessMotion.matches) {
    return;
  }
  const held = new AbortController();
  const { signal } = held;
  button.dataset.held = "true";
  addEventListener(
    "pointermove",
    ({ clientX, clientY }) => {
      const across = holdBack(clientX - startX);
      const down = holdBack(clientY - startY);
      button.style.translate = `${across}px ${down}px`;
    },
    { signal },
  );
  for (const eachEnd of ["pointerup", "pointercancel", "blur"]) {
    addEventListener(
      eachEnd,
      () => {
        held.abort();
        delete button.dataset.held;
        button.style.translate = "";
      },
      { signal },
    );
  }
}

/**
 * Turn how far the pointer went into how far a button follows: less and less, as a rubber
 * band gives.
 *
 * Parameters:
 *     Mandatory:
 *         - distance (number): In pixels, e.g. -40.
 * Returns:
 *     number: The same way, and always less than PULL_REACH.
 */
function holdBack(distance) {
  const stretch = (Math.abs(distance) * PULL_RESISTANCE) / PULL_REACH;

  return Math.sign(distance) * PULL_REACH * (1 - 1 / (stretch + 1));
}

/**
 * Attach pointer ink-spread and rubber-band pull physics to a button or action link.
 *
 * Parameters:
 *     Mandatory:
 *         - button (HTMLElement): Control to enhance (never a [data-glass-drop] droplet).
 */
function wireButtonMotion(button) {
  button.addEventListener("pointerenter", placeInk);
  button.addEventListener("pointerleave", placeInk);
  button.addEventListener("pointerdown", placeInk);
  button.addEventListener("pointerdown", pullButton);
}

for (const eachButton of document.querySelectorAll(
  "button:not([data-glass-drop]), summary, .topbar__open",
)) {
  wireButtonMotion(eachButton);
}
