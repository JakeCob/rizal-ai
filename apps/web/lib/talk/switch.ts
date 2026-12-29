"use client";

import { useSyncExternalStore } from "react";

/**
 * Whether this browser shows the chat (plan 023, D50). Until the chatbot works
 * the chat is hidden: it shows only in a browser that opened the site through
 * the test link, any address with ?talk=on added. The mark is kept in
 * localStorage on this device, so every later page shows the chat too, until
 * an address with ?talk=off is opened.
 *
 * Frontend notes for a reader who knows Python better:
 * - This is the house pattern for a choice the server cannot know (the
 *   language in lib/i18n, the theme in components/theme): a module variable,
 *   read by components through React's useSyncExternalStore. The third
 *   argument of that hook is the server's answer, and here it is always
 *   "off". The server's page and the browser's first render therefore agree,
 *   and the browser draws the chat a moment later, once it has read the mark.
 * - The address is read here, in the browser, and not with Next's
 *   useSearchParams: on a static page that hook stops the production build.
 *   It is read once, when the first component asks, with URLSearchParams, so
 *   the parameters a chat app adds to a link do not get in the way.
 * - Storage can be blocked (private modes, embedded browsers). Every access is
 *   guarded: the test link then works until the page is reloaded.
 * - Every page loads this file, whether the chat is on or off, so it holds
 *   the switch and nothing else and imports nothing but React. The chat's own
 *   code is fetched only when the answer here is "on"
 *   (components/talk/TalkHost.tsx), and what the button and the window tell
 *   each other is fetched with it (components/talk/marks.ts).
 * - Nothing changes the answer while a page is open: the test link is a page
 *   load. The list of listeners is there for the reset, which tests use.
 */
export const TALK_KEY = "rizalai.talk";

/** null until the first read in the browser. */
let on: boolean | null = null;
const listeners = new Set<() => void>();

/** The first read: the address decides if it says so, otherwise the stored mark does. */
function start(): boolean {
  const asked = new URLSearchParams(window.location.search).get("talk");
  try {
    if (asked === "on") window.localStorage.setItem(TALK_KEY, "on");
    else if (asked === "off") window.localStorage.removeItem(TALK_KEY);
    else return window.localStorage.getItem(TALK_KEY) === "on";
  } catch {
    // Blocked storage: what the address asked for holds until the page is reloaded.
  }
  return asked === "on";
}

function isOn(): boolean {
  if (on === null) on = start();
  return on;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const no = () => false;

/** True in a browser that opened the test link. The server and the first render say false. */
export function useTalkOn(): boolean {
  return useSyncExternalStore(subscribe, isOn, no);
}

/** For tests: forget the answer, so the next read starts from the address and the storage again. */
export function resetTalk(): void {
  on = null;
  for (const listener of listeners) listener();
}
