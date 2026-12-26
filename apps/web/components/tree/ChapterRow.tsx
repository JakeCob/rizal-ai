"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { cn } from "@/lib/utils";
import type { TreeLesson } from "@/lib/types.generated";

const ROW = "flex min-h-11 w-full items-center gap-2 py-1 text-left font-serif text-lg leading-snug lg:text-xl";
const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/**
 * One line of the contents page (plan 014 E, D42): the lesson's title, dotted
 * leaders, and the chapters of the Noli it reads. A read row and the current
 * one are links to the lesson. A locked row is a button that explains itself.
 */
export function ChapterRow({ lesson, started }: { lesson: TreeLesson; started: boolean }) {
  const [explained, setExplained] = useState(false);
  const noteId = useId();
  const chapters = lesson.chapters ?? [];
  const state = lesson.status === "done" ? "read" : lesson.status === "active" ? "current" : "locked";
  const label = [lesson.title, spokenChapters(chapters), state].filter(Boolean).join(", ");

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
          <span className="flex-1">{lesson.title}</span>
          <span>{chapters.join(", ")}</span>
        </span>
        <span id={noteId} className="mt-1 block font-sans text-sm">
          {started ? "You are here." : "Start here."} About {lesson.estimated_minutes} minutes.
        </span>
      </Link>
    );
  }

  const inside = (
    <>
      <span aria-hidden className="flex w-4 shrink-0 justify-center">
        {lesson.status === "done" && <ReadMark />}
      </span>
      <span>{lesson.title}</span>
      <span aria-hidden className="min-w-4 flex-1 translate-y-1.5 border-b-2 border-dotted border-border" />
      <span>{chapters.join(", ")}</span>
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
        {explained && <p className="pb-2 pl-6 text-sm text-muted-foreground">This opens once you have read the chapter before it.</p>}
      </div>
    </>
  );
}

function spokenChapters(chapters: number[]): string | null {
  if (chapters.length === 0) return null;
  if (chapters.length === 1) return `chapter ${chapters[0]}`;
  return `chapters ${chapters.slice(0, -1).join(", ")} and ${chapters[chapters.length - 1]}`;
}

/** The red ribbon that hangs over the current row, stitched in the page's color. */
function Ribbon() {
  return (
    <svg aria-hidden="true" data-motif="ribbon" width="26" height="74" viewBox="0 0 26 74" className="absolute -top-1.5 left-4 md:left-3">
      <path d="M0 0H26V74L13 62L0 74Z" fill="var(--danger)" />
      <path d="M3.5 0V65M22.5 0V65" stroke="var(--background)" strokeDasharray="3 3" fill="none" />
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
