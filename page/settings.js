/**
 * What the owner of this site can change. Everyone who opens the site can read this file,
 * so no password or cookie belongs in it.
 */

"use strict";

const SETTINGS = {
  // The address of a relay that visitors may use with its password, e.g.
  // "https://past-papers-relay.name.workers.dev". "" for none: then each needs their own.
  sharedRelay: "https://cityu-past-paper.shingwong088.workers.dev",
  // The public GitHub repository that the deploy button copies the relay from, e.g.
  // "https://github.com/name/past-papers". "" finds it by itself on GitHub Pages.
  repository: "",
  // Whether local.mjs runs the site on the user's own computer; it sets this by itself.
  isLocal: false,
};
