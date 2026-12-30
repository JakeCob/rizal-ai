"use client";

import { useRef, useSyncExternalStore } from "react";
import { useT } from "@/lib/i18n";
import { readThread, subscribeThread } from "@/lib/talk/thread";
import { cn } from "@/lib/utils";
import { Ask } from "./Ask";
import { Conversation } from "./Conversation";
import { TALK_BOX_ID, TALK_LABEL_ID } from "./ids";

export { TALK_BOX_ID, TALK_LABEL_ID };

// How the chat gives way when the window around it is short. The window names itself as a container called
// "talk" (TalkWindow.tsx), and a class that starts with [@container_talk_(max-height:...)] holds only while that
// container is no taller than the size named. On the Talk page there is no such container, so none of it holds.
// Measured in e2e/talk.spec.ts, in English and in Tagalog, whose label is a line or two longer:
// - up to 24rem (a phone with its keyboard up leaves 180 to 320px; a laptop zoomed to 400 percent, 240px): the
//   two lines above the conversation are set smaller, the text box stays one line high until something is typed
//   (an empty box is otherwise as tall as its hint, which wraps on a narrow phone), and the form is tighter
//   (Ask.tsx). The hint for an empty conversation is kept for screen readers only (Conversation.tsx).
// - up to 15rem (the smallest phones with the keyboard up, and that zoomed laptop): the stand-in's note is kept
//   for screen readers only, so the conversation keeps a line or two. The label is never cut for this.
// Tailwind finds classes by reading this file as text, so each one is written out in full.
const FINE = "text-sm [@container_talk_(max-height:24rem)]:text-xs";
const NOTE = "text-muted-foreground [@container_talk_(max-height:15rem)]:sr-only";

/** True while the answers are samples. Read by itself, so that neither typing nor an answer draws the chat's frame again. */
function useSample(): boolean {
  const sample = () => readThread().sample;
  return useSyncExternalStore(subscribeThread, sample, sample);
}

/**
 * The chat as the window (TalkWindow.tsx) and the Talk page (TalkPageChat.tsx)
 * show it (plan 023). This is its frame, and the two parts inside it do the
 * work: Conversation.tsx draws the questions and the answers, Ask.tsx is the
 * text box with Send. The conversation itself lives in lib/talk/thread.ts,
 * outside every component, so the window and the Talk page show the same one.
 *
 * From the top: the line that says Piso is an AI character that speaks as Rizal, and that its answers are not Rizal's
 * own words (SPEC.md 4.2), the stand-in's note while the answers are samples,
 * the conversation (with the credit for the coin's photograph while it is
 * still empty), and the text box with Send. No title and no close button:
 * the window and the Talk page each have their own.
 *
 * Frontend notes for a reader who knows Python better:
 * - Only the conversation scrolls. The label above it and the text box below
 *   it stay where they are, so the label is on screen however long the
 *   conversation grows, and the text box sits above a phone's keyboard.
 * - The parts are a column that shares the window's height (flex). The
 *   conversation takes what the others leave. If a window is so short that
 *   the others do not fit even with no conversation at all (a small phone
 *   held sideways with its keyboard up), the two lines at the top are the
 *   part that is cut, so the text box and Send are never pushed out of view.
 * - `Body` is the element the conversation is drawn as. In the phone's sheet
 *   it is the Drawer's own Content part: the sheet's frame is dragged down to
 *   close it, and Content is the one part a finger scrolls instead. Anywhere
 *   else it is a plain div.
 * - The text box is made here and handed to both parts as a "ref", React's
 *   name for a handle on a real element of the page. The conversation needs
 *   it because a press on "Try again" or on a choice of the warning takes
 *   that button out of the page, and the keyboard's focus has to be put
 *   somewhere first: in the text box.
 */
export function Chat({ Body = "div", className }: { Body?: React.ElementType; className?: string }) {
  const t = useT();
  const sample = useSample();
  const box = useRef<HTMLTextAreaElement | null>(null);

  return (
    <div className={cn("flex min-h-0 flex-1 flex-col", className)}>
      <div className={cn("min-h-0 shrink overflow-hidden px-4 pb-1", FINE)}>
        <p id={TALK_LABEL_ID} className="text-foreground">
          {t.talkLabel}
        </p>
        {/* Where the reader's words go, said where they are typed, once real answers are written (plan 033). */}
        {sample ? <p className={NOTE}>{t.talkSampleNote}</p> : <p className={NOTE}>{t.talkLiveNote}</p>}
      </div>
      <Conversation Body={Body} box={box} />
      <Ask box={box} />
    </div>
  );
}
