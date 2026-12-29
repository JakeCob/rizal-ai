"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Runner } from "@/components/runner/Runner";
import { LanguagePicker } from "@/components/LanguagePicker";
import { printButton } from "@/components/ui/print-button";
import { getApiClient } from "@/lib/api";
import { useT } from "@/lib/i18n";

export default function LessonPage() {
  const t = useT();
  const { id } = useParams<{ id: string }>();
  // /lesson/<id>?quiz=1 is the link from the quiz page (plan 021): straight to the questions.
  const asksForQuiz = useSearchParams().get("quiz") === "1";
  const api = getApiClient();
  const queryClient = useQueryClient();
  const lesson = useQuery({ queryKey: ["lesson", id], queryFn: () => api.getLesson(id) });
  // The contents, for the address of the next chapter (the same cache key as
  // the contents page, so this is usually already loaded).
  const tree = useQuery({ queryKey: ["tree"], queryFn: () => api.getTree() });
  const nextHref = useMemo(() => {
    const lessons = (tree.data?.units ?? []).flatMap((u) => u.lessons).filter((l) => l.published);
    const at = lessons.findIndex((l) => l.id === id);
    const next = at === -1 ? undefined : lessons[at + 1];
    return next ? `/lesson/${next.id}` : null;
  }, [tree.data, id]);
  // The quiz follows the story, so ?quiz=1 counts only for a chapter the contents
  // say is read. Until they have answered, the page waits (the skeleton below)
  // so the story never shows and then jumps to a question. If they
  // fail, or the chapter is not read, the story it is.
  const isRead = (tree.data?.units ?? []).some((u) => u.lessons.some((l) => l.id === id && l.status === "done"));
  const waitsForTree = asksForQuiz && tree.isPending;
  // The choice is made once per visit (one chapter, one query) and kept: reading
  // the story marks the chapter read, and that must not throw the reader into
  // the quiz. Setting state while rendering is React's way to keep a value
  // from an earlier render; it renders again at once, before anything is shown.
  const visit = `${id}:${asksForQuiz ? "quiz" : "story"}`;
  const [start, setStart] = useState<{ visit: string; atQuiz: boolean } | null>(null);
  if (!waitsForTree && start?.visit !== visit) setStart({ visit, atQuiz: asksForQuiz && isRead });
  const startAtQuiz = start?.visit === visit && start.atQuiz;
  const onRead = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ["me"] });
    void queryClient.invalidateQueries({ queryKey: ["tree"] });
  }, [queryClient]);
  const onCompleted = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ["me"] });
    void queryClient.invalidateQueries({ queryKey: ["tree"] });
    void queryClient.invalidateQueries({ queryKey: ["review-due-count"] });
  }, [queryClient]);

  if (lesson.isError) {
    return (
      <div className="flex min-h-dvh flex-col items-center gap-4 p-6 text-center">
        <LanguagePicker className="self-end" />
        <p role="alert" className="mt-auto text-danger">
          {t.lessonFailed}
        </p>
        <Link href="/chapters" className={printButton({ className: "mb-auto w-full md:w-80" })}>
          {t.backToContents}
        </Link>
      </div>
    );
  }
  if (!lesson.data || waitsForTree || start?.visit !== visit) {
    return (
      <div className="flex flex-col gap-4 p-4 md:px-10" aria-busy="true" aria-label={t.lessonLoading}>
        <div className="h-4 w-full animate-pulse rounded-full bg-muted" />
        <div className="mt-6 h-6 w-3/4 animate-pulse rounded bg-muted" />
        <div className="h-6 w-1/2 animate-pulse rounded bg-muted" />
      </div>
    );
  }
  return <Runner key={`${id}:${startAtQuiz ? "quiz" : "story"}`} lesson={lesson.data} api={api} onCompleted={onCompleted} onRead={onRead} nextHref={nextHref} startAtQuiz={startAtQuiz} />;
}
