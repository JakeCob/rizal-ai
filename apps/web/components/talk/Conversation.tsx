"use client";

import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { Quoted } from "@/components/card/Quoted";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { printButton } from "@/components/ui/print-button";
import { useT } from "@/lib/i18n";
import { readThread, retry, showAnswer, skipAnswer, subscribeThread, useTurns, type Turn } from "@/lib/talk/thread";
import { PisoCoin } from "./PisoCoin";

/** The reader counts as "at the end" of the conversation within this many px of it: a finger rarely stops on the last pixel. */
/** The coin's photograph on Wikimedia Commons and the license it is under (public/piso/SOURCE.md, D52). */
const COIN_PHOTO = "https://commons.wikimedia.org/wiki/File:Philngc1pisoobv.jpg";
const COIN_LICENSE = "https://creativecommons.org/licenses/by-sa/4.0/";
// The links take a press though the hint they lie in lets one through to the conversation under it.
const CREDIT = "pointer-events-auto underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

const NEAR_END = 24;
/** Air kept above an entry that is scrolled to the top of the conversation. */
const ABOVE = 8;

const SPEAKER = "text-xs font-bold tracking-wide text-muted-foreground";
// Faded, and a press does nothing, but never the browser's `disabled`: see Ask.tsx on why.
const UNAVAILABLE = "aria-disabled:cursor-not-allowed aria-disabled:opacity-40";

/**
 * The conversation of the chat (plan 023, behaviors 22 to 32): every question
 * with what Piso, the AI character that speaks as Rizal, said to it, drawn from the turns kept in
 * lib/talk/thread.ts. It reads the turns alone, so typing in the text box
 * does not draw it again.
 *
 * Each turn is two entries: the reader's question, and the character's side,
 * which is one of six things: "Writing an answer", the answer, the warning
 * before a chapter not yet read, "the answer was not shown", "the answer did
 * not arrive" with Try again, or "the chat is resting". Every entry starts
 * with who speaks, in words on the screen, so a reader who cannot see hears
 * "Piso, AI as Rizal" before everything the chat says.
 *
 * Frontend notes for a reader who knows Python better:
 * - role="log" with aria-live="polite" makes this one element a "live
 *   region": a screen reader speaks what is added to it, once it has finished
 *   what it was saying. A live region has to be in the page before anything
 *   is added, so it is there, empty, before the first question, and the hint
 *   for an empty conversation stands outside it. Nothing inside it is a live
 *   region of its own, or every line would be spoken twice.
 * - What is spoken is what is added. So the character's entry is not edited
 *   when the answer arrives: the entry that said "Writing an answer" is taken
 *   out and a new one is put in, whole, speaker and all. React does that
 *   when an element's `key` changes, and the key here holds the turn's state.
 * - That is also why the buttons in here put the focus in the text box before
 *   they act: the press replaces the entry the button is in, and a focus left
 *   on a button that is gone falls to the top of the page.
 * - tabIndex 0 lets a keyboard reach the conversation and scroll it with the
 *   arrow keys.
 * - "relative" on the conversation: words kept for screen readers only
 *   ("sr-only") are taken out of the line, and inside a box that scrolls they
 *   stay behind unless the box is "positioned". It is also what makes each
 *   entry's offsetTop a distance from the conversation's own top, which the
 *   scrolling below counts on.
 * - Scrolling (behavior 32): a new entry is scrolled to only if the reader
 *   was at the conversation's end before it came. A reader who has scrolled
 *   up to read is left there. "Before it came" has to be measured before
 *   React changes the page, and the store calls its subscribers at that
 *   moment, so the measuring is done in a subscription. The reader's own
 *   question is the exception: sending is their act, and they must see it
 *   land. An entry taller than the window is shown from its first line,
 *   which can leave the reader short of the end (in a window 256px tall one
 *   question fills the conversation). So a reader who is still exactly where
 *   the chat last put them counts as following too.
 */
export function Conversation({ Body = "div", box }: { Body?: React.ElementType; box: React.RefObject<HTMLTextAreaElement | null> }) {
  const t = useT();
  const turns = useTurns();
  const log = useRef<HTMLElement | null>(null);
  /** The turns as they were at the last drawing. */
  const drawn = useRef<readonly Turn[]>([]);
  /** Whether the reader was following the conversation just before the turns last changed. */
  const wasAtEnd = useRef(true);
  /** Where the conversation was last scrolled to from here. A reader still there has not scrolled away. */
  const put = useRef<number | null>(null);

  useEffect(
    () =>
      subscribeThread(() => {
        const el = log.current;
        // Typing changes the store too. Only a change of the turns is a new entry on its way.
        if (!el || readThread().turns === drawn.current) return;
        const atEnd = el.scrollHeight - el.clientHeight - el.scrollTop <= NEAR_END;
        wasAtEnd.current = atEnd || (put.current !== null && Math.abs(el.scrollTop - put.current) <= 1);
      }),
    [],
  );

  // A layout effect runs after React has changed the page and before the browser paints, so the reader never sees the jump.
  useLayoutEffect(() => {
    const el = log.current;
    const before = drawn.current;
    drawn.current = turns;
    if (!el || turns.length === 0) return;
    // More turns than before: the reader has just sent a question, or the chat has just been put up with a conversation in it.
    const asked = turns.length > before.length;
    if (!asked && !wasAtEnd.current) return;
    const changed = asked ? turns[turns.length - 1] : turns.find((turn, i) => turn !== before[i]);
    const entry = changed && el.querySelector<HTMLElement>(`[data-turn="${changed.id}"][data-says="${asked ? "you" : "piso"}"]`);
    const end = el.scrollHeight - el.clientHeight;
    el.scrollTop = entry ? Math.min(end, Math.max(0, entry.offsetTop - ABOVE)) : end;
    put.current = el.scrollTop;
  }, [turns]);

  const waiting = turns.some((turn) => turn.state === "writing");
  const toBox = useCallback(() => box.current?.focus(), [box]);

  return (
    <>
      {turns.length === 0 && (
        // No height of its own: the hint lies over the top of the empty conversation, and takes no room from it.
        <div className="relative h-0">
          <div className="pointer-events-none absolute inset-x-0 top-px px-4 pt-2 text-sm text-muted-foreground">
            <p className="[@container_talk_(max-height:24rem)]:sr-only">{t.talkEmpty}</p>
            {/* The credit that the coin's photograph is used under (public/piso/SOURCE.md, D52): the photographer,
                linked to the picture's page, and the license, linked to its text. It is here and not under the
                label: on a small phone with the keyboard up the label needs every line there is. In a window
                too short for the hint it is taken away whole: hidden links would still take the keyboard's focus. */}
            <p className="mt-2 text-xs [@container_talk_(max-height:24rem)]:hidden">
              {/* Each link's name adds "(opens in a new tab)" for a screen reader. It is an aria-label and not a
                  hidden word inside the link, so the comma stays on the line with the words before it. */}
              <a href={COIN_PHOTO} target="_blank" rel="noopener noreferrer" aria-label={`${t.talkCoinCredit} ${t.newTab}`} className={CREDIT}>
                {t.talkCoinCredit}
              </a>
              {", "}
              <a href={COIN_LICENSE} target="_blank" rel="noopener noreferrer" aria-label={`${t.talkCoinLicense} ${t.newTab}`} className={CREDIT}>
                {t.talkCoinLicense}
              </a>
            </p>
          </div>
        </div>
      )}
      {/* touch-auto: inside the sheet, whose frame takes no scrolling of its own, this is the part a finger
          may scroll. overscroll-contain: reaching its end does not start scrolling the page behind. */}
      <Body
        ref={log}
        role="log"
        aria-live="polite"
        aria-label={t.talkLog}
        tabIndex={0}
        className="relative flex min-h-0 flex-1 touch-auto flex-col gap-3 overflow-y-auto overscroll-contain border-t border-border px-4 py-2 text-[15px] leading-relaxed focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      >
        {turns.map((turn) => (
          <Entries key={turn.id} turn={turn} waiting={waiting} toBox={toBox} />
        ))}
      </Body>
    </>
  );
}

type EntryProps = {
  turn: Turn;
  /** An answer is on its way: nothing else can be asked for until it is in. */
  waiting: boolean;
  /** Puts the keyboard's focus in the text box. */
  toBox: () => void;
};

/**
 * One turn: the question, then the character's side. memo: a turn that did
 * not change is not drawn again when another one does (the store keeps
 * unchanged turns as the same objects).
 */
const Entries = memo(function Entries({ turn, waiting, toBox }: EntryProps) {
  const t = useT();
  const question = `talk-question-${turn.id}`;
  // True once this turn has been seen being written, here, by this reader. Its answer then comes in "said" by
  // the coin. An answer that was already there when the chat was put up is not said again. (Setting state while
  // drawing is React's way to follow an input without drawing the stale state first.)
  const [heard, setHeard] = useState(turn.state === "writing");
  if (turn.state === "writing" && !heard) setHeard(true);
  const talking = turn.state === "writing" || (turn.state === "answered" && heard && "once");
  return (
    <>
      <div data-turn={turn.id} data-says="you" className="flex max-w-[85%] shrink-0 flex-col self-end rounded-[2px] border border-border bg-muted px-3 py-2">
        <p className={SPEAKER}>{t.talkYou}</p>
        {/* The reader's own line breaks are kept, and a long word without a space wraps. */}
        <p id={question} className="wrap-anywhere whitespace-pre-wrap">
          {turn.question}
        </p>
      </div>
      {/* The key holds the state: when it changes, this entry is replaced by a new one and not edited (see above). */}
      <div key={turn.state} data-turn={turn.id} data-says="piso" data-state={turn.state} className="flex shrink-0 flex-col gap-1">
        {/* Piso's coin beside its name (plan 029), so the answer is seen to come from Piso. It rocks while the
            answer is being written, and a few times more as the answer comes in. The reader's own entry above
            has no picture. */}
        <p className={`${SPEAKER} flex items-center gap-2`}>
          <PisoCoin mark={false} talking={talking} className="size-7 shrink-0" />
          {t.talkPiso}
        </p>
        <Said turn={turn} waiting={waiting} toBox={toBox} question={question} />
      </div>
    </>
  );
});

/** What the character's side of a turn holds, by the turn's state. */
function Said({ turn, waiting, toBox, question }: EntryProps & { question: string }) {
  const t = useT();
  switch (turn.state) {
    case "writing":
      return (
        <p className="text-muted-foreground">
          {t.talkWriting}
          {/* Three dots that rise in turn (app/globals.css), for the eye only: the words already say it. */}
          <span data-talk-dots="" aria-hidden="true" className="talk-dots">
            <i />
            <i />
            <i />
          </span>
        </p>
      );
    case "answered":
      return <Answer turn={turn} />;
    case "warning":
      return (
        <>
          <p>{t.talkSpoiler}</p>
          <div className="flex flex-wrap gap-2 pt-1">
            {/* Each button names its question as its description: with two warnings in a conversation, a screen reader says which one this is. */}
            <button
              type="button"
              aria-describedby={question}
              aria-disabled={waiting || undefined}
              className={printButton({ size: "small", className: UNAVAILABLE })}
              onClick={() => {
                if (waiting) return;
                toBox();
                showAnswer(turn.id);
              }}
            >
              {t.talkSpoilerShow}
            </button>
            <button
              type="button"
              aria-describedby={question}
              className={printButton({ tone: "plain", size: "small" })}
              onClick={() => {
                toBox();
                skipAnswer(turn.id);
              }}
            >
              {t.talkSpoilerSkip}
            </button>
          </div>
        </>
      );
    case "skipped":
      return <p className="text-muted-foreground">{t.talkSpoilerSkipped}</p>;
    case "failed":
      return (
        <>
          <p>{t.talkFailed}</p>
          <div className="flex pt-1">
            <button
              type="button"
              aria-describedby={question}
              aria-disabled={waiting || undefined}
              className={printButton({ tone: "plain", size: "small", className: UNAVAILABLE })}
              onClick={() => {
                if (waiting) return;
                toBox();
                retry(turn.id);
              }}
            >
              {t.talkRetry}
            </button>
          </div>
        </>
      );
    case "resting":
      return <p>{t.talkResting}</p>;
  }
}

/**
 * An answer: the character's sentences with Rizal's own words set apart in
 * them, and under it the passages it was written from (plan 023, behaviors
 * 24 to 26; SPEC.md 4.2).
 *
 * The quotes handed to the shared part are the ones the store let in, and
 * the store lets in only what lib/talk/quotes.ts found word for word in the
 * passage it names. A quote that failed that check is not in the list, so
 * its words are drawn as the character's plain text (non-negotiable 1).
 *
 * "Where this comes from" is a disclosure: a button that shows and hides the
 * passages. It names its answer as its description, so a screen reader says
 * which answer it belongs to. The opened panel is marked aria-live="off": it
 * is inside the conversation, a live region, and would otherwise be read out
 * the moment it opens, before the reader has moved to it.
 */
/**
 * Brings the passages into view when "Where this comes from" opens. The
 * button of the newest answer is the last thing in the conversation, at the
 * foot of the window, so without this its passages would open below the edge
 * and a press would seem to do nothing. The conversation scrolls down just
 * far enough to show the list's end, and never so far that the button the
 * reader pressed leaves the top.
 *
 * React calls a function given as `ref` with the element when it enters the
 * page, which for this list is the moment the panel opens.
 */
function reveal(list: HTMLUListElement | null) {
  const log = list?.closest<HTMLElement>('[role="log"]');
  const button = list?.closest("[data-says]")?.querySelector("button");
  if (!list || !log || !button) return;
  const window = log.getBoundingClientRect();
  const below = list.getBoundingClientRect().bottom + ABOVE - window.bottom;
  const room = button.getBoundingClientRect().top - ABOVE - window.top;
  if (below > 0 && room > 0) log.scrollTop += Math.min(below, room);
}

function Answer({ turn }: { turn: Extract<Turn, { state: "answered" }> }) {
  const t = useT();
  const said = `talk-answer-${turn.id}`;
  return (
    <>
      <p id={said} className="wrap-anywhere whitespace-pre-wrap">
        <Quoted text={turn.answer.text} spans={turn.answer.quotes} spoken={{ start: t.talkQuoteStart, end: t.talkQuoteEnd }} />
      </p>
      <Collapsible>
        <CollapsibleTrigger
          render={
            <button
              type="button"
              aria-describedby={said}
              className="group flex min-h-11 items-center gap-1 rounded-[2px] text-sm font-bold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            />
          }
        >
          {t.talkSources}
          <ChevronDown aria-hidden className="size-4 shrink-0 text-muted-foreground group-aria-expanded:rotate-180" />
        </CollapsibleTrigger>
        <CollapsibleContent aria-live="off">
          <ul ref={reveal} className="flex flex-col gap-3 border-l-2 border-border pb-1 pl-3">
            {turn.answer.passages.map((passage) => (
              <li key={passage.id} className="flex flex-col gap-1">
                <p lang={passage.language} className="font-serif">
                  {passage.text}
                </p>
                <cite className="text-xs not-italic text-muted-foreground">{passage.source}</cite>
              </li>
            ))}
          </ul>
        </CollapsibleContent>
      </Collapsible>
    </>
  );
}
