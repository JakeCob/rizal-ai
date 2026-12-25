import Link from "next/link";
import { printButton } from "@/components/ui/print-button";
import { bookAndPart, partLabel, type NextLesson } from "@/lib/tree/summary";

/**
 * The next lesson in the desktop progress column (plan 010). From lg it does
 * the job of the phone's ReadingBar.
 */
export function NextLessonCard({ next }: { next: NextLesson | null }) {
  if (!next) {
    return (
      <section className="rounded-[2px] border border-border bg-card p-4">
        <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Up next</h2>
        <p className="mt-2 text-base font-extrabold">All caught up</p>
        <p className="mt-1 text-sm text-muted-foreground">New chapters open here as they are written.</p>
      </section>
    );
  }
  const { unit, lesson } = next;
  return (
    <section className="rounded-[2px] border border-primary/30 bg-primary-tint p-4">
      <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Up next</h2>
      <p className="mt-2 text-xs font-bold text-muted-foreground">
        {partLabel(unit.order_index)}: {bookAndPart(unit.title).part}
      </p>
      <p className="mt-1 font-serif text-lg font-bold leading-snug">{lesson.title}</p>
      <p className="mt-1 text-sm text-muted-foreground">
        About {lesson.estimated_minutes} minutes
      </p>
      <Link
        href={`/lesson/${lesson.id}`}
        className={printButton({ className: "mt-4 w-full" })}
      >
        Go to lesson
      </Link>
    </section>
  );
}
