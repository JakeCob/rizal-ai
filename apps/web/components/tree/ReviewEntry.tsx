import Link from "next/link";
import { printButton } from "@/components/ui/print-button";

/** GET /review/due lists at most this many, so a full list means "or more". */
const DUE_LIMIT = 10;

/**
 * The way into review from home (plan 014 D). It used to sit only on the
 * out-of-hearts screen, which is gone (D42). Shows nothing until something is
 * due, so a new learner sees only the contents.
 */
export function ReviewEntry({ due }: { due: number | undefined }) {
  if (!due) return null;
  const count = due >= DUE_LIMIT ? `${DUE_LIMIT} or more` : String(due);
  return (
    <section aria-label="Review" className="mb-6 flex items-center justify-between gap-4 rounded-[2px] border border-border bg-card p-4">
      <p className="font-serif text-lg leading-snug">
        {count} {due === 1 ? "exercise is" : "exercises are"} ready to review.
      </p>
      <Link
        href="/practice"
        className={printButton({ tone: "plain", size: "small", className: "shrink-0" })}
      >
        Practice now
      </Link>
    </section>
  );
}
