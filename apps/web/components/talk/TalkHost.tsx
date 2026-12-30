"use client";

import { useTalkOn } from "@/lib/talk/switch";
import { part } from "./part";
import { TalkOffer } from "./TalkSpot";

// The chat's two files that are fetched on demand, only in a browser that has the chat on.
const useTalkButton = part(() => import("./TalkButton"));
const useTalkWindow = part(() => import("./TalkWindow"));

/**
 * The chat's one place at the root of the app (plan 023), around every page
 * (app/providers.tsx). It reads the switch, and nothing of the chat happens
 * anywhere unless it says so.
 *
 * With the chat off it draws the page and nothing else, and asks for no
 * file. With it on:
 * - It fetches the round button and offers it to the page through TalkOffer;
 *   each page's TalkSpot draws it where that page wants it.
 * - It fetches the chat window at once, not at the first press, and mounts it
 *   after the page. The window is not part of any page, so it stays mounted
 *   while the reader goes from page to page, and the conversation stays with
 *   it. The button is drawn only when the window has arrived and can hear it
 *   (the "ready" mark in marks.ts), so a press is never lost.
 *
 * "After the page" also decides the keyboard's order: Tab goes through the
 * page and its foot menu first, then into the open window.
 *
 * Frontend notes for a reader who knows Python better:
 * - This file, lib/talk/switch.ts, part.ts and TalkSpot.tsx are all of the
 *   chat that a browser downloads while the chat is off, on every page. So
 *   they are kept to a few lines and import nothing but React and each
 *   other. Everything else, also the error boundary that keeps a fault in
 *   the chat from taking the page with it, is inside the two files fetched
 *   on demand.
 * - It does not ask Next which page is showing. That one import cost every
 *   page about 0.7 kB in the production build; marks.ts says how the window
 *   knows instead.
 */
export function TalkHost({ children }: { children?: React.ReactNode }) {
  const on = useTalkOn();
  const TalkButton = useTalkButton(on);
  const TalkWindow = useTalkWindow(on);
  return (
    <TalkOffer value={on ? TalkButton : null}>
      {children}
      {on && TalkWindow && <TalkWindow />}
    </TalkOffer>
  );
}
