"use client";

import { useSyncExternalStore } from "react";
import { VISIT_KEY } from "./visit-script";

export { VISIT_KEY, VISIT_SCRIPT } from "./visit-script";

/**
 * Who has been here before (plan 017). A first-time visitor sees the landing
 * page at the home address; a learner who has started sees the contents. The
 * mark lives in localStorage on this device, like the theme and the language
 * (tech debt 32), and shows as data-visited on <html>, which the inline
 * script sets before the first paint and app/globals.css reads to keep the
 * landing page from flashing in front of a returning learner.
 *
 * Storage can be blocked (private modes, embedded views), so every access is
 * guarded and a blocked storage still remembers for this page.
 */
const VISIT_EVENT = "rizalai:visited";

let memory = false;

export function hasVisited(): boolean {
  if (memory) return true;
  try {
    return window.localStorage.getItem(VISIT_KEY) === "1";
  } catch {
    return false;
  }
}

/** Remember that this browser has gone past the landing page. */
export function markVisited(): void {
  if (hasVisited()) return;
  memory = true;
  try {
    window.localStorage.setItem(VISIT_KEY, "1");
  } catch {
    // Blocked storage: the mark holds for this page only.
  }
  document.documentElement.dataset.visited = "1";
  window.dispatchEvent(new Event(VISIT_EVENT));
}

/** Forget the in-memory mark (tests). */
export function forgetVisit(): void {
  memory = false;
}

function subscribe(onChange: () => void) {
  window.addEventListener(VISIT_EVENT, onChange);
  return () => window.removeEventListener(VISIT_EVENT, onChange);
}

/** The server cannot know: it renders the landing page, and the client corrects it as it hydrates. */
export function useVisited(): boolean {
  return useSyncExternalStore(subscribe, hasVisited, () => false);
}
