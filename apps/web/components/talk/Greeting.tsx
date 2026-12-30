"use client";

import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n";
import { useTalkOpen } from "./marks";

/** Set on a device once the chat has been opened there: it is not greeted again. */
export const MET_KEY = "rizalai.talk.met";
/** The greeting comes this long after the round button, so the two do not arrive as one thing. */
export const GREETING_AFTER_MS = 1200;
/** And stays this long: time to read three words twice, then the page is the reader's again. */
export const GREETING_FOR_MS = 8000;

/** True once the greeting has been shown in this load of the site. Every page has a button of its own; only the first one greets. */
let greeted = false;

/** For tests: forget that this load has been greeted. */
export function resetGreeting(): void {
  greeted = false;
}

function hasMet(): boolean {
  try {
    return window.localStorage.getItem(MET_KEY) !== null;
  } catch {
    return false;
  }
}

function remember(): void {
  try {
    window.localStorage.setItem(MET_KEY, "1");
  } catch {
    // Blocked storage: the greeting comes again on the next load, which is harmless.
  }
}

/**
 * The greeting beside the chat's round button (plan 029): a small bubble
 * that says "Talk to me", as if Piso said it. The owner asked for it, with
 * the words in both languages.
 *
 * It is drawn inside the button (TalkButton.tsx), so a press on it is a
 * press on the button and needs no code of its own. It is for the eye only:
 * the button already has its name, "Talk to Piso", and a screen reader is
 * not told the greeting as well.
 *
 * It is a guest on the page, so it is kept short and rare: it comes a moment
 * after the button, stays eight seconds, shows once per load of the site
 * (not on every page), and never again on a device that has opened the chat.
 *
 * Frontend notes for a reader who knows Python better:
 * - Its coming and going are two timers in an effect, and not a CSS
 *   animation eight seconds long: the site shortens every animation to
 *   nothing for a reader who asked for reduced motion (app/globals.css), and
 *   the greeting would then be over before it was seen. Only the way it
 *   slides in is CSS (.talk-greets), and that is the part such a reader does
 *   without.
 * - `greeted` is a plain variable of this file. It lives as long as the page
 *   is loaded and is shared by the button of every page, which is exactly
 *   "once per load".
 */
export function Greeting() {
  const t = useT();
  const open = useTalkOpen();
  const [shown, setShown] = useState(false);

  // Put away at once when the chat opens. Setting state while drawing is React's way to follow a change of
  // input without first drawing the stale state (TalkButton.tsx does the same).
  if (open && shown) setShown(false);

  useEffect(() => {
    if (open) {
      greeted = true;
      remember();
      return;
    }
    if (greeted || hasMet()) return;
    let go: ReturnType<typeof setTimeout> | undefined;
    const come = setTimeout(() => {
      greeted = true;
      setShown(true);
      go = setTimeout(() => setShown(false), GREETING_FOR_MS);
    }, GREETING_AFTER_MS);
    return () => {
      clearTimeout(come);
      clearTimeout(go);
    };
  }, [open]);

  if (!shown || open) return null;
  return (
    <span
      data-talk-greets=""
      aria-hidden="true"
      // To the left of the coin, level with its middle, with a small tail that points at it. In the bar's navy
      // and gold, like the speech mark on the coin.
      className="talk-greets absolute top-1/2 right-[calc(100%+0.75rem)] -translate-y-1/2 rounded-[2px] border border-(--bar-gold) bg-(--bar) px-3 py-1.5 text-sm font-bold whitespace-nowrap text-(--bar-foreground) shadow-[2px_3px_0_var(--bar-shadow)] after:absolute after:top-1/2 after:-right-[5px] after:size-2 after:-translate-y-1/2 after:rotate-45 after:border-t after:border-r after:border-(--bar-gold) after:bg-(--bar)"
    >
      {t.talkGreeting}
    </span>
  );
}
