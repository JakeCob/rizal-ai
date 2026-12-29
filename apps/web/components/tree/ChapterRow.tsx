"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { titleIn, useLang, useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { CLEAR_OF_READING_BAR } from "./ReadingBar";
import type { TreeLesson } from "@/lib/types.generated";

const ROW = "flex min-h-11 w-full items-center gap-2 py-1 text-left font-serif text-lg leading-snug lg:text-xl";
// The scroll margins keep a row the keyboard brings into view clear of the two bars that stay on screen: the start
// button at the foot of a phone, and the top bar from 1280px (5rem, as the parts in Contents).
const FOCUS = cn(
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
  CLEAR_OF_READING_BAR,
  "xl:scroll-mt-20",
);

/**
 * One line of the contents page (plan 014 E, D42): the lesson's title, dotted
 * leaders, and the chapters of the Noli it reads. A read row and the current
 * one are links to the lesson. A locked row is a button that explains itself.
 */
export function ChapterRow({ lesson, started }: { lesson: TreeLesson; started: boolean }) {
  const [explained, setExplained] = useState(false);
  const noteId = useId();
  const t = useT();
  const title = titleIn(useLang(), lesson);
  const chapters = lesson.chapters ?? [];
  const state = lesson.status === "done" ? t.read : lesson.status === "active" ? t.current : t.locked;
  const label = [title, chapters.length > 0 && t.chapters(chapters), state].filter(Boolean).join(", ");

  if (lesson.status === "active") {
    return (
      <Link
        href={`/lesson/${lesson.id}`}
        aria-label={label}
        aria-describedby={noteId}
        aria-current="true"
        data-status="active"
        className={cn("relative -mx-4 my-1 block bg-highlight py-3 pr-4 pl-14 font-serif text-highlight-foreground md:mx-0 md:pr-2", FOCUS)}
      >
        <Ribbon />
        <span className="flex items-baseline gap-2 text-xl leading-tight font-bold lg:text-2xl">
          <span className="flex-1">{title}</span>
          <span className="shrink-0 whitespace-nowrap">{chapters.join(", ")}</span>
        </span>
        <span id={noteId} className="mt-1 block font-sans text-sm">
          {started ? t.youAreHere : t.startHere} {t.minutes(lesson.estimated_minutes)}.
        </span>
      </Link>
    );
  }

  const inside = (
    <>
      <span aria-hidden className="flex w-4 shrink-0 justify-center">
        {lesson.status === "done" && <ReadMark />}
      </span>
      <span>{title}</span>
      <span aria-hidden className="min-w-4 flex-1 translate-y-1.5 border-b-2 border-dotted border-border" />
      <span className="shrink-0 whitespace-nowrap">{chapters.join(", ")}</span>
    </>
  );

  if (lesson.status === "done") {
    return (
      <Link href={`/lesson/${lesson.id}`} aria-label={label} data-status="done" className={cn(ROW, FOCUS, "hover:bg-muted")}>
        {inside}
      </Link>
    );
  }

  return (
    <>
      <button
        type="button"
        aria-label={label}
        aria-expanded={explained}
        aria-controls={noteId}
        data-status="locked"
        onClick={() => setExplained((v) => !v)}
        className={cn(ROW, FOCUS, "text-muted-foreground")}
      >
        {inside}
      </button>
      <div id={noteId} aria-live="polite">
        {explained && <p className="pb-2 pl-6 text-sm text-muted-foreground">{t.lockedNote}</p>}
      </div>
    </>
  );
}

/** The bookmark ribbon over the current row: the logo's navy stitched in gold (gold stitched in navy in dark). */
function Ribbon() {
  return (
    <svg aria-hidden="true" data-motif="ribbon" width="26" height="74" viewBox="0 0 26 74" className="absolute -top-1.5 left-4 md:left-3">
      <path d="M0 0H26V74L13 62L0 74Z" fill="var(--ribbon)" />
      <path d="M3.5 0V65M22.5 0V65" stroke="var(--ribbon-stitch)" strokeDasharray="3 3" fill="none" />
    </svg>
  );
}

/** A pen tick, drawn a little uneven like the other marks. */
function ReadMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="text-success-foreground">
      <path d="M2.5 8.8L6 12.5C8 8 10.5 5 14 2.8" />
    </svg>
  );
}
