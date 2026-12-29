"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { SitePage } from "@/components/SitePage";
import { Band } from "@/components/landing/sections";
import { getApiClient } from "@/lib/api";
import { titleIn, useLang, useT } from "@/lib/i18n";
import { isWritten } from "@/lib/tree/summary";
import type { TreeLesson } from "@/lib/types.generated";

const LINK =
  "flex min-h-11 items-center text-sm font-bold text-foreground underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/**
 * Quiz in the menu (plan 021): every written chapter with the way to its quiz.
 *
 * Frontend notes for a reader who knows Python better:
 * - The list is the same request as the contents page (the ["tree"] cache
 *   key), so coming from there it is already loaded.
 * - A chapter's state decides its row. Read ("done"): a link to
 *   /lesson/<id>?quiz=1, which opens the lesson on its first question. Being
 *   read ("active"): a link to the story, since the quiz is about it. Not open
 *   yet ("locked"): words only. Chapters open one at a time, by reading (plan 019).
 * - A reload that fails while the list is on screen leaves the list alone: the
 *   error shows only when there is nothing to show. With no written chapter,
 *   a sentence says so in place of an empty list.
 * - Each link's name ends with its chapter's title, hidden from the eye, so a
 *   screen reader's list of links does not say "Take the quiz" five times.
 */
export default function QuizPage() {
  const t = useT();
  const api = getApiClient();
  const tree = useQuery({ queryKey: ["tree"], queryFn: () => api.getTree() });
  const lessons = (tree.data?.units ?? []).flatMap((u) => u.lessons).filter(isWritten);

  return (
    <SitePage>
      <Band labelledBy="quiz-title" className="flex-1 bg-background">
        <div className="mx-auto w-full max-w-3xl">
          <h1 id="quiz-title" className="text-center font-script text-5xl leading-none lg:text-6xl">
            {t.quizTitle}
          </h1>
          <p className="mx-auto mt-4 max-w-[46ch] text-center text-base leading-relaxed text-balance">{t.quizAbout}</p>

          {tree.isPending && (
            <div className="mt-10 flex flex-col gap-5" aria-busy="true" aria-label={t.contentsLoading}>
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-11 w-full animate-pulse rounded-[2px] bg-muted" />
              ))}
            </div>
          )}
          {tree.isError && !tree.data && (
            <div className="mt-10 flex flex-col items-center text-center">
              <p role="alert" className="text-danger">
                {t.contentsFailed}
              </p>
              <Link href="/chapters" className={LINK}>
                {t.seeAllChapters}
              </Link>
            </div>
          )}
          {tree.data && lessons.length === 0 && <p className="mt-10 text-center text-muted-foreground">{t.quizEmpty}</p>}
          {lessons.length > 0 && (
            <ol className="mt-10 border-t border-border">
              {lessons.map((lesson) => (
                <QuizRow key={lesson.id} lesson={lesson} />
              ))}
            </ol>
          )}
        </div>
      </Band>
    </SitePage>
  );
}

/** One chapter: its title, then what its state allows. On a phone the two stack; from 640px they share a line. */
function QuizRow({ lesson }: { lesson: TreeLesson }) {
  const t = useT();
  const title = titleIn(useLang(), lesson);
  return (
    <li className="flex flex-col border-b border-border py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <h2 className="min-w-0 font-serif text-lg leading-snug">{title}</h2>
      {lesson.status === "done" && (
        <Link href={`/lesson/${lesson.id}?quiz=1`} className={`${LINK} shrink-0`}>
          {t.quizTake}
          <span className="sr-only">: {title}</span>
        </Link>
      )}
      {lesson.status === "active" && (
        <Link href={`/lesson/${lesson.id}`} className={`${LINK} shrink-0`}>
          {t.quizReadFirst}
          <span className="sr-only">: {title}</span>
        </Link>
      )}
      {lesson.status === "locked" && <p className="flex min-h-11 shrink-0 items-center text-sm text-muted-foreground">{t.quizLocked}</p>}
    </li>
  );
}
