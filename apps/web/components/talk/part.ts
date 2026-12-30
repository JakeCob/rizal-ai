"use client";

import { useSyncExternalStore, type ComponentType } from "react";

/**
 * One part of the chat that is fetched only when something uses it (plan 023):
 * `part(() => import("./TalkButton"))` gives a hook that answers the part once
 * it is wanted and its file has arrived, and null until then and if the file
 * never arrives.
 *
 * Frontend notes for a reader who knows Python better:
 * - `import("./File")` written as a call is what makes the bundler put that
 *   file in a download of its own, fetched at the call and not with the page.
 * - React has a helper for this, React.lazy, and the first version used it.
 *   It reports a file that fails by throwing an error while React draws. In
 *   the browser that cost a page change: when a chat file was refused while a
 *   menu link's page was on its way, React's recovery from the error dropped
 *   the page change, and the reader stayed on the old page (5 of 5 presses
 *   made 79 to 211ms after the refusal, e2e/talk.spec.ts). A file that fails
 *   is an ordinary event for a phone on a weak signal, so here it is not an
 *   error: the hook keeps answering null, the chat is not offered, and
 *   nothing is thrown. A reload asks again.
 * - The hook takes one word, whether the part is wanted (the chat is on).
 *   Until it is, nothing is asked for: React is handed a subscribe function
 *   that does nothing. Once it is, React subscribes right after drawing, and
 *   the first subscription asks for the file, once, and only in a browser.
 * - A component drawn after the file arrived gets the part on its first
 *   drawing, so the round button does not blink on each new page.
 */
export function part<P>(load: () => Promise<{ default: ComponentType<P> }>): (wanted: boolean) => ComponentType<P> | null {
  let got: ComponentType<P> | null = null;
  let asked = false;
  const users = new Set<() => void>();

  function subscribe(onChange: () => void) {
    users.add(onChange);
    if (!asked) {
      asked = true;
      load().then(
        (file) => {
          got = file.default;
          for (const tell of users) tell();
        },
        () => {
          // The file did not arrive: the part stays null. The browser has already put the failed request on its console.
        },
      );
    }
    return () => {
      users.delete(onChange);
    };
  }

  return function usePart(wanted: boolean) {
    return useSyncExternalStore(
      wanted ? subscribe : idle,
      () => got,
      () => null,
    );
  };
}

/** A subscription to nothing, for a part that is not wanted yet. One function for all, so React sees no change. */
function idle() {
  return () => undefined;
}
