"use client";

import { useLayoutEffect, useState, useSyncExternalStore } from "react";
import { printButton } from "@/components/ui/print-button";
import { useT } from "@/lib/i18n";
import { MAX_QUESTION_CHARS, countChars, readThread, send, subscribeThread, useDraft } from "@/lib/talk/thread";
import { cn } from "@/lib/utils";
import { TALK_BOX_ID, TALK_LABEL_ID } from "./ids";
import { useMedia } from "./useMedia";

/** The count of characters shows from here on, so the limit is seen before it is reached (plan 023, behavior 29). */
const COUNT_FROM = 400;
/** The two lines that belong to the text box: it names them as part of its description while they show. */
const COUNT_ID = "talk-count";
const TOO_LONG_ID = "talk-too-long";
/** True for a mouse or a trackpad, which come with a keyboard that has keys. A finger is "coarse". */
const FINE_POINTER = "(pointer: fine)";

// The short-window tiers of Chat.tsx, for this part: up to 24rem the form is tighter and the text box stays one
// line high until something is typed. Tailwind finds classes by reading this file as text, so each is written out.
const FORM = "py-2 [@container_talk_(max-height:24rem)]:py-1";
const BOX =
  "max-h-28 [@container_talk_(max-height:24rem)]:max-h-[4.5rem] [@container_talk_(max-height:24rem)]:placeholder:truncate";

/** Whether the browser can size a text box by its content on its own. */
function sizesByContent(): boolean {
  return typeof CSS !== "undefined" && typeof CSS.supports === "function" && CSS.supports("field-sizing", "content");
}

/** True while an answer is on its way. Read by itself, so that the text box is not drawn again for the answer's words. */
function useWaiting(): boolean {
  const waiting = () => readThread().waiting;
  return useSyncExternalStore(subscribeThread, waiting, () => false);
}

/**
 * The chat's text box and its Send button (plan 023, behaviors 22, 23 and 29).
 * What is typed is kept in the conversation's store (lib/talk/thread.ts), not
 * here, so it survives a change of page and a change of the window's form.
 *
 * Frontend notes for a reader who knows Python better:
 * - Send is never given the browser's `disabled`. A disabled button cannot
 *   hold the keyboard's focus: if it were switched off while a reader stood on
 *   it, the focus would fall to the top of the page. It says "unavailable" to
 *   a screen reader instead (aria-disabled), looks faded, and a press does
 *   nothing. The same goes while an answer is on its way.
 * - A press on Send must not take the focus out of the text box: on a phone
 *   that would fold the keyboard down and up again at every message. A browser
 *   moves the focus when the mouse button (or the finger) goes down, so that
 *   one event is told to skip its default. The click still arrives.
 * - Enter: a chat on a PC sends on Enter, and a chat on a phone has an Enter
 *   key that makes a new line and a Send button. The code cannot see the
 *   keyboard, so it asks what the main pointer is: a mouse means keys.
 *   While a letter is being composed (an accent typed in two strokes, or an
 *   input method choosing a word) Enter belongs to that, and is left alone;
 *   keyCode 229 is how older Safari says the same thing.
 * - No maxlength on the box: it would cut a pasted text without a word. The
 *   box takes anything, the count shows from 400 characters on, and a
 *   message over 500 is refused on sending, with the reason.
 * - That reason is in a live region of its own (aria-live): an element whose
 *   new words a screen reader speaks. It has to be in the page before the
 *   words come, so it is always there, empty. It is not in the conversation,
 *   which is a live region too: the reason is about the box, and the box
 *   names it as part of its description (aria-describedby) and is marked
 *   invalid until the text is short enough.
 * - The text is 16px (text-base): an iPhone zooms the page when a field with
 *   smaller text takes the focus.
 */
export function Ask({ box }: { box: React.RefObject<HTMLTextAreaElement | null> }) {
  const t = useT();
  const [draft, setDraft] = useDraft();
  const waiting = useWaiting();
  const keys = useMedia(FINE_POINTER);
  // True from a refused try until the text is short enough again.
  const [refused, setRefused] = useState(false);

  const count = countChars(draft);
  const over = count > MAX_QUESTION_CHARS;
  if (refused && !over) setRefused(false);
  const tooLong = refused && over;
  const counted = count >= COUNT_FROM;
  const nothingToSend = draft.trim() === "" || waiting;

  // The box grows with the question by CSS (field-sizing). Safari before 26.2 and Firefox do not know that
  // property: there the height is set from the text, before the screen is drawn, and the class max-h caps it.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el || sizesByContent()) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`;
  }, [box, draft]);

  function attempt() {
    if (nothingToSend) return;
    setRefused(send() === "too_long");
    // Sent or refused, the reader goes on in the box: to write the next question, or to shorten this one.
    box.current?.focus();
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        attempt();
      }}
      className={cn("shrink-0 border-t border-border px-4", FORM)}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-xs">
        <div aria-live="polite" className="min-w-0">
          <p id={TOO_LONG_ID} className="pb-1 text-danger-foreground empty:hidden">
            {tooLong ? t.talkTooLong(MAX_QUESTION_CHARS) : null}
          </p>
        </div>
        {counted && (
          <p id={COUNT_ID} className={cn("ml-auto pb-1", over ? "font-bold text-danger-foreground" : "text-muted-foreground")}>
            {t.talkCount(count, MAX_QUESTION_CHARS)}
          </p>
        )}
      </div>
      <div className="flex items-end gap-2">
        <textarea
          ref={box}
          id={TALK_BOX_ID}
          aria-label={t.talkBox}
          aria-describedby={cn(TALK_LABEL_ID, counted && COUNT_ID, tooLong && TOO_LONG_ID)}
          aria-invalid={tooLong || undefined}
          placeholder={t.talkBoxHint}
          rows={1}
          enterKeyHint={keys ? "send" : "enter"}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || event.shiftKey || !keys) return;
            if (event.nativeEvent.isComposing || event.keyCode === 229) return;
            event.preventDefault();
            attempt();
          }}
          className={cn(
            "min-h-11 min-w-0 flex-1 resize-none rounded-[2px] border border-foreground bg-background px-3 py-2 text-base leading-6 text-foreground [field-sizing:content] placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-invalid:border-danger",
            BOX,
          )}
        />
        <button
          type="submit"
          aria-disabled={nothingToSend || undefined}
          onMouseDown={(event) => event.preventDefault()}
          className={printButton({ size: "small", className: "min-w-11 shrink-0 aria-disabled:cursor-not-allowed aria-disabled:opacity-40" })}
        >
          {t.talkSend}
        </button>
      </div>
    </form>
  );
}
