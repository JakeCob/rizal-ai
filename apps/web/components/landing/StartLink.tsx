"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { printButton } from "@/components/ui/print-button";
import { getApiClient } from "@/lib/api";
import { useT } from "@/lib/i18n";
import { nextLesson } from "@/lib/tree/summary";

/**
 * The start link of the front page and the life page: one tap into the
 * learner's next lesson (lesson 1 for someone new), "Continue reading" once a
 * chapter is read.
 *
 * The requests use the same cache keys as the contents page (["tree"]) and
 * the lesson page (["lesson", id]), so two of these on one page cost one
 * request each, and the lesson is already there when the visitor taps: it
 * opens without a spinner. If the API is slow or down the link points at the
 * contents; it is never an error state.
 *
 * holdsTalk is for the front page's first screen (SPEC.md 4.2, plan 032): it
 * marks the link with data-talk-waits, and the chat's round button stays away
 * while it would lie on a link so marked (components/talk/TalkButton.tsx). On
 * a short phone in Tagalog it otherwise lies on this link's right end.
 */
export function StartLink({ holdsTalk = false }: { holdsTalk?: boolean }) {
  const t = useT();
  const api = getApiClient();
  const tree = useQuery({ queryKey: ["tree"], queryFn: () => api.getTree() });
  const next = tree.data ? nextLesson(tree.data) : null;
  const started = tree.data?.units.some((u) => u.lessons.some((l) => l.status === "done")) ?? false;
  // The lesson the link opens: fetched ahead, so the tap shows it at once.
  const nextId = next?.lesson.id;
  useQuery({ queryKey: ["lesson", nextId], queryFn: () => api.getLesson(nextId!), enabled: Boolean(nextId) });

  return (
    <Link href={nextId ? `/lesson/${nextId}` : "/chapters"} data-talk-waits={holdsTalk ? "" : undefined} className={printButton({ className: "w-full sm:w-80" })}>
      {started ? t.continueReading : t.startReading}
    </Link>
  );
}
