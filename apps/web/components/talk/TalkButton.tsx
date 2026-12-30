"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { TALK_BUTTON_ID, talkHandle } from "./handle";
import { useTalkOpen, useTalkPlace, useTalkReady } from "./marks";
import { Greeting } from "./Greeting";
import { PisoCoin } from "./PisoCoin";
import { TalkBoundary } from "./TalkBoundary";
import type { TalkSpotProps } from "./TalkSpot";
import { FROM_LG, useMedia } from "./useMedia";

// The button is 1rem above the holder's line (bottom-4 below). So a holder that sticks this far above the foot of
// the screen keeps the button 1rem above the edge, or as far as a phone's safe area (the home indicator) reaches.
const AT_THE_FOOT = "bottom-[max(0px,calc(env(safe-area-inset-bottom)-1rem))]";

// 56px and round, and the whole of it is Piso the coin (PisoCoin.tsx, plan 026): the photograph, with a line around
// it, is the button's edge, so the button has no border, background or shadow of its own. The focus ring has two tones, a gold line
// and navy around it: one tone alone vanishes on either the navy bands or the paper. The gold is a real outline,
// since forced-colors modes keep outlines and drop shadows. The last four classes are for a finger: a long press
// selects nothing and opens no menu, a double tap does not zoom, and there is no grey flash on a tap.
// Where the coin rests in its holder: 1rem (or the phone's safe area) from the right, 1rem above the holder's line,
// 56px. The button has these, and so has the holder's unseen marker, which the front page's rule measures.
const PLACE = "absolute right-[max(1rem,env(safe-area-inset-right))] bottom-4 size-14";
const BUTTON = cn(
  PLACE,
  "pointer-events-auto flex items-center justify-center rounded-full",
  "active:brightness-90",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--bar-gold)",
  "focus-visible:shadow-[0_0_0_6px_var(--bar)]",
  "touch-manipulation select-none [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none]",
);

/**
 * The chat's round button and the place it rests in (plan 023, D50). Fetched
 * on demand by TalkHost.tsx, only in a browser that has the chat on, and drawn
 * by each page's TalkSpot.
 *
 * Frontend notes for a reader who knows Python better:
 * - The button is not fixed to the window's corner. On a phone no corner is
 *   free: the contents page's start bar, the foot menu and a page's last
 *   button are all there. It is in the page's flow instead, where the page
 *   puts a TalkSpot, and position: sticky keeps it at the foot of the screen
 *   until the reader reaches that place. The contents page's start bar works
 *   the same way.
 * - Two elements do it. The strip is an empty band 88px tall (1rem, the
 *   button's 56px, 1rem): the room the button comes to rest in at the page's
 *   end, where it covers nothing. The holder after it has no height, so it
 *   takes no room and nothing but the button lies over the page; it is the
 *   part that sticks, and the button stands on its top edge. While the holder
 *   sticks the button floats over the page; when the page's end scrolls in,
 *   the holder is back in its place under the strip and the button is in it.
 * - pointer-events-none on the holder lets a press through; the button turns
 *   them back on for itself. A link that lies beside the button still works.
 * - z-20 is above the contents page's start bar (10) and below the bar at the
 *   top from 1280px (30), the language menu (40) and the sheets (50).
 * - The button is a Dialog.Trigger: Base UI's button for a dialog. Through the
 *   shared handle (handle.ts) it opens the window that is mounted at the root
 *   of the app, carries aria-expanded and aria-controls, and tells the window
 *   whether a finger, a mouse or a key pressed it.
 * - Nothing is drawn until the window says it is ready (marks.ts): a press on
 *   a button whose window has not arrived would be lost.
 * - The error boundary is put around the button here, inside the file that is
 *   fetched with the chat, so that the code every page loads does not carry it.
 *   If the button breaks while React draws it, the page stays whole.
 */
export default function TalkButton(props: TalkSpotProps) {
  return (
    <TalkBoundary>
      <Place {...props} />
    </TalkBoundary>
  );
}

function Place({ where = "foot", at, stick }: TalkSpotProps) {
  // Mounted is enough, drawn or not: the window stays open on a page that has a place for the button (marks.ts).
  useTalkPlace();
  const ready = useTalkReady();
  const fromLg = useMedia(FROM_LG);
  if (!ready) return null;
  // The contents page has a spot on each side of 1024px. Only the one for this screen draws, so there is one button.
  if (at && (at === "from-lg") !== fromLg) return null;
  return <Spot where={where} stick={stick} />;
}

function Spot({ where, stick }: Required<Pick<TalkSpotProps, "where">> & Pick<TalkSpotProps, "stick">) {
  const t = useT();
  const place = useRef<HTMLSpanElement | null>(null);
  const away = useAwayAtFirst(place);
  const foot = where === "foot";

  return (
    <>
      {/* Before the foot menu the strip is the menu's own band grown upward: its color, with its top line. Before
          the contents page's start bar it is the page's own paper. mt-auto is what the foot menu had: on a page
          shorter than the screen it pushes the strip and the menu to the foot together. */}
      <div data-talk="strip" className={cn("h-22 shrink-0 print:hidden", foot && "mt-auto border-t border-border bg-desk")} />
      {/* The holder is the last thing before the foot menu, so "[&+footer]" reaches the menu: it gives up its own
          top line and auto margin, which the strip now has. Before the start bar the holder is inside the
          contents page's column, so it crosses that column's side padding to reach the page's right edge (1rem
          under 768px, 2.5rem from there: app/chapters/page.tsx). The button is then 1rem from the page's edge
          as on every other page, and neither it nor the open window shifts sideways from page to page. */}
      <div data-talk="holder" className={cn("pointer-events-none sticky z-20 h-0 print:hidden", stick ?? AT_THE_FOOT, foot ? "[&+footer]:mt-0 [&+footer]:border-t-0" : "-mx-4 md:ml-0 md:-mr-10")}>
        {/* The coin's place, measured by the front page's rule below. It is here whether the button is or not, so
            the rule can ask "would the coin lie on a link?" before there is a coin. */}
        <span ref={place} data-talk="place" aria-hidden="true" className={cn(PLACE, "pointer-events-none")} />
        {!away && (
          <Dialog.Trigger handle={talkHandle} id={TALK_BUTTON_ID} aria-label={t.talkTitle} className={BUTTON}>
            <PisoCoin className="size-full" />
            {/* "Talk to me", for a few seconds, beside the coin and inside the button (Greeting.tsx, plan 029). */}
            <Greeting />
          </Dialog.Trigger>
        )}
      </div>
    </>
  );
}

/** How near the coin may come to a marked link, in px. */
const CLEAR = 8;

/**
 * The front page's rule (SPEC.md 4.2, as plan 032 changed it): the button is
 * there from the first screen on, and stays away only while it would lie on
 * a link the page has marked with data-talk-waits, or within 8px of one. The
 * front page marks its first screen's start button and the link under it
 * (components/landing/Landing.tsx). On most screens neither is ever in the
 * coin's corner; on a short phone in Tagalog they are, until the page has
 * been scrolled a little. A page with no such mark has the button at once.
 *
 * The rule used to be "away while the start button is on screen at all",
 * which hid the coin and its greeting from the first screen of every phone.
 * The owner asked twice where the coin was.
 *
 * One exception. On a wider screen the window stays open from page to page,
 * so a reader can arrive at the front page with it open. The button is how the
 * window is closed and where the focus returns when it closes, so it stays
 * while the window is open, and after that until its place is clear: a button
 * that vanished at the moment of closing would take the focus with it.
 *
 * Frontend notes for a reader who knows Python better:
 * - "Would lie on" is measured, not guessed: the holder carries an unseen
 *   marker exactly where the coin rests, and getBoundingClientRect gives its
 *   box and each marked link's box in the same screen coordinates.
 * - The boxes move when the page scrolls, when the window changes size (a
 *   phone's address bar sliding away is a change of size) and when the page
 *   grows or shrinks (a font arriving, the language changing). So the
 *   measuring runs again on each of those, at most once per frame
 *   (requestAnimationFrame). On a page with no marked link nothing listens.
 * - The first measuring is in a layout effect, which runs before the browser
 *   paints: the button is there, or not, at first paint, and never shows
 *   first and hides after. The strip and the holder are drawn all along, so
 *   the page's height does not change under the reader.
 */
function useAwayAtFirst(place: React.RefObject<HTMLElement | null>): boolean {
  const open = useTalkOpen();
  const [onALink, setOnALink] = useState(true);
  const [kept, setKept] = useState(false);

  useLayoutEffect(() => {
    const marked = [...document.querySelectorAll("[data-talk-waits]")];
    if (marked.length === 0) {
      setOnALink(false);
      return;
    }
    let frame = 0;
    let waiting = false;
    const measure = () => {
      waiting = false;
      const coin = place.current?.getBoundingClientRect();
      if (!coin) return;
      setOnALink(
        marked.some((link) => {
          const box = link.getBoundingClientRect();
          // A link that is not drawn has an empty box, and nothing lies on it.
          if (box.width === 0 && box.height === 0) return false;
          return box.left < coin.right + CLEAR && coin.left - CLEAR < box.right && box.top < coin.bottom + CLEAR && coin.top - CLEAR < box.bottom;
        }),
      );
    };
    const soon = () => {
      if (waiting) return;
      waiting = true;
      frame = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", soon, { passive: true });
    window.addEventListener("resize", soon);
    const grown = typeof ResizeObserver === "function" ? new ResizeObserver(soon) : null;
    grown?.observe(document.body);
    return () => {
      window.removeEventListener("scroll", soon);
      window.removeEventListener("resize", soon);
      grown?.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [place]);

  // "Kept" is remembered from one drawing to the next: it starts when the window is open while the coin would
  // lie on a marked link, and ends when its place is clear. Setting state while drawing is React's own way to
  // derive one state from another; it draws again at once with the new value.
  const keep = onALink && (open || kept);
  if (keep !== kept) setKept(keep);

  return onALink && !keep;
}
