import Link from "next/link";
import { cn } from "@/lib/utils";

/** GET /review/due lists at most this many, so a full list means "or more". */
const DUE_LIMIT = 10;

/**
 * The way into review from home (plan 014 D). It used to sit only on the
 * out-of-hearts screen, which is gone (D42). Shows nothing until something is
 * due, so a new learner sees only the path.
 */
export function ReviewEntry({ due }: { due: number | undefined }) {
  if (!due) return null;
  const count = due >= DUE_LIMIT ? `${DUE_LIMIT} or more` : String(due);
  return (
    <section aria-label="Review" className="mb-6 flex items-center justify-between gap-4 rounded-2xl border-2 border-border bg-card p-4">
      <p className="font-serif text-lg leading-snug">
        {count} {due === 1 ? "exercise is" : "exercises are"} ready to review.
      </p>
      <Link
        href="/practice"
        className={cn(
          "flex min-h-11 shrink-0 items-center rounded-xl border-2 border-foreground px-4 text-sm font-extrabold",
          "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/50",
        )}
      >
        Practice now
      </Link>
    </section>
  );
}
