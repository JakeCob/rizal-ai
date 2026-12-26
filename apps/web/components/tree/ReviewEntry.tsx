"use client";

import Link from "next/link";
import { printButton } from "@/components/ui/print-button";
import { useT } from "@/lib/i18n";

/**
 * The way into review from home (plan 014 D). It used to sit only on the
 * out-of-hearts screen, which is gone (D42). Shows nothing until something is
 * due, so a new learner sees only the contents.
 */
export function ReviewEntry({ due }: { due: number | undefined }) {
  const t = useT();
  if (!due) return null;
  return (
    <section aria-label={t.review} className="mb-6 flex items-center justify-between gap-4 rounded-[2px] border border-border bg-card p-4">
      <p className="font-serif text-lg leading-snug">
        {t.due(due)}
      </p>
      <Link
        href="/practice"
        className={printButton({ tone: "plain", size: "small", className: "shrink-0" })}
      >
        {t.practiceNow}
      </Link>
    </section>
  );
}
