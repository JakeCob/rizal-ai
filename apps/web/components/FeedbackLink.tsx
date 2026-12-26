"use client";

import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/** Where feedback goes. Set NEXT_PUBLIC_FEEDBACK_URL to a form for readers with no GitHub account. */
const FEEDBACK_URL = process.env.NEXT_PUBLIC_FEEDBACK_URL || "https://github.com/JakeCob/rizal-ai/issues/new";

/** The feedback link on home and at the end of a lesson (SPEC.md section 5). A new tab, so nothing is lost. */
export function FeedbackLink({ className }: { className?: string }) {
  const t = useT();
  return (
    <a
      href={FEEDBACK_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "flex min-h-11 items-center justify-center self-center px-3 text-sm text-muted-foreground underline underline-offset-4",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        className,
      )}
    >
      {t.sendFeedback} <span className="sr-only">{t.newTab}</span>
    </a>
  );
}
