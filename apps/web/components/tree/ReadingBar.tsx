"use client";

import Link from "next/link";
import { printButton } from "@/components/ui/print-button";
import { useT } from "@/lib/i18n";
import type { NextLesson } from "@/lib/tree/summary";

/**
 * Home's one main button (plan 014 E). It stays at the bottom of the phone's
 * screen, in thumb reach. From lg the progress column's card does this job.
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
