"use client";

import { useSyncExternalStore } from "react";

/**
 * Whether this browser shows the chat (plan 023; plan 027, D53). Since
 * 2026-12-30 the chat is shown to every visitor, as a test version whose
 * answers are samples. Two things hide it:
 * - An address with ?talk=off added hides it on this device. The choice is
 *   kept in localStorage, so every later page is without the chat too, until
 *   an address with ?talk=on is opened.
 * - A build made with NEXT_PUBLIC_TALK=off is the hidden build of plan 023:
 *   no visitor sees the chat, and it shows only in a browser that opened the
 *   test link, any address with ?talk=on added. This is the way back without
 *   a change to the code (docs/rollback.md, Plan 027).
 *
 * Frontend notes for a reader who knows Python better:
 * - This is the house pattern for a choice the server cannot know (the
 *   language in lib/i18n, the theme in components/theme): a module variable,
 *   read by components through React's useSyncExternalStore. The third
 *   argument of that hook is the server's answer, and here it is always
 *   "off", also now that the chat is on for everyone. The server's page and
 *   the browser's first render therefore agree, and the browser draws the
 *   chat a moment later, once it has read the address and the storage. An
 *   answer of "on" from the server would make a browser that chose
 *   ?talk=off fetch the chat's files once before it noticed.
 * - A setting whose name starts with NEXT_PUBLIC_ is written into the
 *   browser's files when the site is built. Changing it on the host needs a
 *   new build to take effect.
 * - The address is read here, in the browser, and not with Next's
 *   useSearchParams: on a static page that hook stops the production build.
 *   It is read once, when the first component asks, with URLSearchParams, so
 *   the parameters a chat app adds to a link do not get in the way.
 * - Storage can be blocked (private modes, embedded browsers). Every access is
 *   guarded: what the address asked for then holds until the page is reloaded.
 * - Every page loads this file, whether the chat is on or off, so it holds
 *   the switch and nothing else and imports nothing but React. The chat's own
 *   code is fetched only when the answer here is "on"
 *   (components/talk/TalkHost.tsx), and what the button and the window tell
 *   each other is fetched with it (components/talk/marks.ts).
 * - Nothing changes the answer while a page is open: a link with ?talk= in
 *   it is a page load. The list of listeners is there for the reset, which
 *   tests use.
 */
export const TALK_KEY = "rizalai.talk";

/** null until the first read in the browser. */
let on: boolean | null = null;
const listeners = new Set<() => void>();

/** What a browser gets that never opened a link with ?talk= in it: the chat, unless the build hides it. */
function shownToAll(): boolean {
  return process.env.NEXT_PUBLIC_TALK !== "off";
}

/** The first read: the address decides if it says so, then the stored choice, then the build. */
function start(): boolean {
  const asked = new URLSearchParams(window.location.search).get("talk");
  const choice = asked === "on" || asked === "off" ? asked : null;
  try {
    if (choice) window.localStorage.setItem(TALK_KEY, choice);
    const kept = choice ?? window.localStorage.getItem(TALK_KEY);
    if (kept === "on") return true;
    if (kept === "off") return false;
  } catch {
    // Blocked storage: what the address asked for holds until the page is reloaded.
    if (choice) return choice === "on";
  }
  return shownToAll();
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

/** True in a browser that shows the chat: every browser, but one that chose ?talk=off or one on the hidden build. The server and the first render say false. */
export function useTalkOn(): boolean {
  return useSyncExternalStore(subscribe, isOn, no);
}

/** For tests: forget the answer, so the next read starts from the address and the storage again. */
export function resetTalk(): void {
  on = null;
  for (const listener of listeners) listener();
}
