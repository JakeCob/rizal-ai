"use client";

import Link from "next/link";
import { printButton } from "@/components/ui/print-button";
import { useT } from "@/lib/i18n";
import type { NextLesson } from "@/lib/tree/summary";

/**
 * For a link above the bar: when the keyboard brings it into view from below,
 * the browser stops at the foot of the screen, which is behind this bar. The
 * margin is the bar's height (with the phone's safe area) and some air, so
 * the link ends above it. From lg there is no bar.
 */
export const CLEAR_OF_READING_BAR = "scroll-mb-[calc(6rem+env(safe-area-inset-bottom))] lg:scroll-mb-0";

/**
 * For the chat's round button, which rides on the bar (plan 023): how far
 * above the foot of the screen the bar's top edge is, as a sticky offset.
 * It is the bar's own height, part by part: the double rule (3px), the
 * padding above the button (pt-3), the button (min-h-13) and the padding
 * below it, which is the phone's safe area or 1rem. Change the bar below and
 * this changes with it; e2e/talk.spec.ts measures the button against the bar.
 * Used only while the bar is drawn.
 */
export const ON_READING_BAR = "bottom-[calc(3px+0.75rem+3.25rem+max(1rem,env(safe-area-inset-bottom)))]";

/**
 * Home's one main button (plan 014 E). It stays at the bottom of the phone's
 * screen, in thumb reach. From lg the side column's card does this job.
 */
export function ReadingBar({ next, started }: { next: NextLesson | null; started: boolean }) {
  const t = useT();
  if (!next) return null;
  return (
    <div className="rule-double-top sticky bottom-0 z-10 -mx-4 bg-background px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] md:mx-0 md:px-0 lg:hidden">
      <Link href={`/lesson/${next.lesson.id}`} className={printButton({ className: "w-full" })}>
        {started ? t.continueReading : t.startReading}
      </Link>
    </div>
  );
}
