"use client";

import Link from "next/link";
import { printButton } from "@/components/ui/print-button";
import { titleIn, useLang, useT } from "@/lib/i18n";
import { bookAndPart, type NextLesson } from "@/lib/tree/summary";

/**
 * The next lesson in the desktop progress column (plan 010). From lg it does
 * the job of the phone's ReadingBar.
 */
export function NextLessonCard({ next }: { next: NextLesson | null }) {
  const t = useT();
  const lang = useLang();
  if (!next) {
    return (
      <section className="rounded-[2px] border border-border bg-card p-4">
        <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{t.upNext}</h2>
        <p className="mt-2 text-base font-extrabold">{t.allCaughtUp}</p>
        <p className="mt-1 text-sm text-muted-foreground">{t.allCaughtUpNote}</p>
      </section>
    );
  }
  const { unit, lesson } = next;
  return (
    <section className="rounded-[2px] border border-primary/30 bg-primary-tint p-4">
      <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{t.upNext}</h2>
      <p className="mt-2 text-xs font-bold text-muted-foreground">
        {t.part(unit.order_index)}: {bookAndPart(titleIn(lang, unit)).part}
      </p>
      <p className="mt-1 font-serif text-lg font-bold leading-snug">{titleIn(lang, lesson)}</p>
      <p className="mt-1 text-sm text-muted-foreground">
        {t.minutes(lesson.estimated_minutes)}
      </p>
      <Link
        href={`/lesson/${lesson.id}`}
        className={printButton({ className: "mt-4 w-full" })}
      >
        {t.goToLesson}
      </Link>
    </section>
  );
}
