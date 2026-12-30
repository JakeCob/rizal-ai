"use client";

import { useLayoutEffect, useState, useSyncExternalStore } from "react";

/**
 * What the round button and the chat window tell each other (plan 023). The
 * button is in the page and the window is at the root of the app, outside
 * every page, so neither is drawn inside the other and neither can hand the
 * other a value directly. They meet here, in a few module variables read
 * through React's useSyncExternalStore: the house pattern (lib/i18n, the
 * theme, lib/talk/switch.ts).
 *
 * - "ready": the window is mounted and will hear a press. The button is drawn
 *   only then, so no press is lost.
 * - "open": the window is open. The front page's button needs to know.
 * - "in the page": the window's element is in the page, open or closed and
 *   still fading out. The Talk page draws its own chat only once this is
 *   down (TalkPageChat.tsx): the window closes itself there, and for the
 *   length of its fade the page would otherwise hold two chats, with two
 *   text boxes of one id and two conversations a screen reader listens to.
 * - The places: each TalkSpot that is in the page now. The window does not
 *   read the page's address. It looks at these instead. A page with no place
 *   for the button (a lesson, practice, the Talk page) has no window, so the
 *   window closes when the last place is gone. And when a place that was
 *   there is gone, the page it stood in is gone, which is what closes the
 *   sheet on any change of page.
 *
 * Why not the address: Next's usePathname is the plain way to know the page.
 * Measured on production builds, one use of next/navigation at the root of
 * the app, or in a file the root fetches on demand, made the bundler cut
 * Next's own start-up code into other files, and every page of the site
 * downloaded about 0.7 kB more with the chat off (plan 023, behavior 34).
 *
 * Only the files fetched on demand import this one (TalkButton.tsx and
 * TalkWindow.tsx), so a browser with the chat off never downloads it. That is
 * why these marks are not in lib/talk/switch.ts, which every page loads.
 */
let ready = false;
let open = false;
let inPage = false;
/** Replaced by a new set at every change, never changed in place: React compares the object to see a change. */
let places: ReadonlySet<object> = new Set();
const NONE: ReadonlySet<object> = new Set();
const listeners = new Set<() => void>();

function tell(): void {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const no = () => false;

/** True once the chat window is mounted and will hear a press: the round button is drawn only then. */
export function useTalkReady(): boolean {
  return useSyncExternalStore(subscribe, () => ready, no);
}

/** True while the chat window is open. */
export function useTalkOpen(): boolean {
  return useSyncExternalStore(subscribe, () => open, no);
}

/** True while the chat window's element is in the page: open, or closed and still fading out. */
export function useTalkInPage(): boolean {
  return useSyncExternalStore(subscribe, () => inPage, no);
}

/** For the chat window alone. */
export function setTalkInPage(next: boolean): void {
  if (inPage === next) return;
  inPage = next;
  tell();
}

/** For the chat window alone. */
export function setTalkReady(next: boolean): void {
  if (ready === next) return;
  ready = next;
  tell();
}

/** For the chat window alone. */
export function setTalkOpen(next: boolean): void {
  if (open === next) return;
  open = next;
  tell();
}

/**
 * For the round button's place: says "a place for the button is in the page"
 * for as long as the caller is mounted, drawn or not.
 *
 * Frontend notes for a reader who knows Python better:
 * - useState with a function keeps one object for the life of this place,
 *   which is how the window tells this place from the next page's.
 * - A layout effect runs when the place enters the page, before the browser
 *   paints, and the function it returns runs when the place leaves. On a
 *   change of page React takes the old page out and puts the new one in as
 *   one step, and readers of the store draw again only after that step: the
 *   window never sees the empty moment between two pages, and it is closed
 *   before a lesson's first paint.
 */
export function useTalkPlace(): void {
  const [place] = useState(() => ({}));
  useLayoutEffect(() => {
    places = new Set(places).add(place);
    tell();
    return () => {
      const left = new Set(places);
      left.delete(place);
      places = left;
      tell();
    };
  }, [place]);
}

/** For the chat window: the places for the round button that are in the page now. */
export function useTalkPlaces(): ReadonlySet<object> {
  return useSyncExternalStore(
    subscribe,
    () => places,
    () => NONE,
  );
}

/** For tests: forget everything. */
export function resetMarks(): void {
  ready = false;
  open = false;
  inPage = false;
  places = new Set();
  tell();
}
