"use client";

import { useT } from "@/lib/i18n";
import { Chat } from "./Chat";
import { useTalkInPage } from "./marks";
import { TalkBoundary } from "./TalkBoundary";

/**
 * The chat on the Talk page (plan 023, behavior 20): the same conversation as
 * the window's, in the page, under the page's title. app/talk/page.tsx fetches
 * this file only in a browser that has the chat on.
 *
 * `fallback` is what the page shows in its place if the chat breaks while it
 * draws: the page hands in its "Coming later" band, so a fault here leaves the
 * Talk page as it was before the chat was shown, not empty. The error boundary is
 * put around the chat in this file, which comes only with the chat, so the
 * page's own code does not carry it (see TalkBoundary.tsx).
 *
 * Frontend notes for a reader who knows Python better:
 * - The chat's frame has a height of its own, so that the conversation
 *   scrolls inside it and the text box stays in view, as in the window. A
 *   frame as tall as its content would push the text box down the page with
 *   every answer. The height is what a screen leaves under the bar, the
 *   title and the page's padding, and never less than 24rem. It is counted
 *   in svh, the screen's height with a phone browser's bars showing: unlike
 *   vh or dvh it does not change when those bars slide away, so the frame
 *   does not jump while the page scrolls.
 * - A reader can arrive here with the chat window open. The window closes
 *   itself on this page, but it fades out first, and for that moment the
 *   page would hold two chats: two text boxes with one id, and two
 *   conversations that a screen reader listens to (measured: 140ms on a
 *   desktop, 174ms on a phone). So the frame stays empty until the window's
 *   element has left the page (the "in the page" mark of marks.ts).
 * - The title is this page's h1, set like the other pages' titles. The
 *   section is named by it, which makes it a landmark a screen reader can
 *   jump to.
 */
export default function TalkPageChat({ fallback }: { fallback?: React.ReactNode }) {
  return (
    <TalkBoundary fallback={fallback}>
      <InThePage />
    </TalkBoundary>
  );
}

function InThePage() {
  const t = useT();
  const windowInPage = useTalkInPage();
  return (
    <section aria-labelledby="talk-page-title" className="flex flex-1 flex-col items-center bg-background px-4 pt-8 pb-6 lg:pt-10">
      <h1 id="talk-page-title" className="text-center font-script text-5xl leading-none lg:text-6xl">
        {t.talkTitle}
      </h1>
      <div className="mt-6 flex h-[max(24rem,calc(100svh-16rem))] w-full max-w-2xl flex-col rounded-[2px] border border-foreground bg-popover pt-3 text-popover-foreground shadow-[3px_4px_0_var(--bar-shadow)]">
        {!windowInPage && <Chat />}
      </div>
    </section>
  );
}
