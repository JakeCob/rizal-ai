"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * The two screen sizes the chat's code has to know, written in rem exactly as
 * the stylesheet's own breakpoints are (Tailwind's md and lg), so the code and
 * the CSS change over at the same width, also for a reader who set a larger
 * default text size in the browser.
 */
/** Room for the small window: the framed card's width (768px) and 480px of height. Below either, the sheet. */
export const ROOM_FOR_WINDOW = "(min-width: 48rem) and (min-height: 30rem)";
/** From 1024px the contents page has no start bar at the foot of the screen. */
export const FROM_LG = "(min-width: 64rem)";

/**
 * Whether a media query holds, kept up to date as the screen is resized or
 * turned. CSS could hide one of two copies, but then both would be in the
 * page: two buttons with one id, or two dialogs. So the choice is made here,
 * in code, and only one is ever drawn. The server's answer is "no": the chat
 * is never drawn on the server (lib/talk/switch.ts).
 */
export function useMedia(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      if (typeof window.matchMedia !== "function") return () => undefined;
      const media = window.matchMedia(query);
      media.addEventListener("change", onChange);
      return () => media.removeEventListener("change", onChange);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => typeof window.matchMedia === "function" && window.matchMedia(query).matches,
    () => false,
  );
}
