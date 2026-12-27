"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { ExerciseView } from "@/components/runner/ExerciseView";
import { useShortcuts } from "@/components/runner/useShortcuts";
import { LanguagePicker } from "@/components/LanguagePicker";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { getApiClient } from "@/lib/api";
import { useT } from "@/lib/i18n";
import { ApiError } from "@/lib/api/client";
import { correctAnswerText, isEmptyResponse, type ExerciseResponse } from "@/lib/runner/grade";
import { PrintButton, printButton } from "@/components/ui/print-button";
import { cn } from "@/lib/utils";
import type { ReviewAnswerOut } from "@/lib/types.generated";

let visits = 0;

/**
 * Practice session over due review items (SPEC.md 6.6), opened from home.
 * Grading happens on the server here because review answers reschedule the
 * item; the round trip is acceptable outside the lesson runner.
 */
export default function PracticePage() {
  const t = useT();
  const api = getApiClient();
  const queryClient = useQueryClient();
  // A key per visit, so the list is never reused: the API refuses an item that
  // was already answered, and an old list would be a list of refusals.
  const [visit] = useState(() => ++visits);
  const due = useQuery({
    queryKey: ["review", "due", visit],
    queryFn: () => api.getReviewDue(),
    staleTime: Infinity,
    gcTime: 0,
  });
  const [index, setIndex] = useState(0);
  const [response, setResponse] = useState<ExerciseResponse | null>(null);
  const [result, setResult] = useState<ReviewAnswerOut | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const startedAt = useRef(Date.now());

  useEffect(() => {
    startedAt.current = Date.now();
    setResponse(null);
    setResult(null);
    setFailed(false);
  }, [index]);

  const items = due.data?.items ?? [];
  const item = items[index];

  const submit = async () => {
    if (!item || !response || isEmptyResponse(response) || busy) return;
    setBusy(true);
    setFailed(false);
    try {
      const out = await api.postReviewAnswer({
        exercise_id: item.exercise.id,
        response,
        duration_ms: Math.max(0, Date.now() - startedAt.current),
      });
      setResult(out);
      void queryClient.invalidateQueries({ queryKey: ["review-due-count"] });
    } catch (error) {
      // 409: answered elsewhere, for example in another tab. Move on.
      if (error instanceof ApiError && error.status === 409) setIndex((i) => i + 1);
      else setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  // Enter checks, then moves on, like the footer button (plan 010).
  useShortcuts({
    onEnter: () => {
      if (!item) return;
      if (result) setIndex((i) => i + 1);
      else void submit();
    },
  });

  if (due.isPending) return <p className="p-6 text-center text-muted-foreground">{t.practiceLoading}</p>;
  if (!item) {
    return (
      <div className="relative flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
        <LanguagePicker className="absolute top-1.5 right-3 md:top-3 md:right-6" />
        <h1 className="text-2xl font-extrabold">{items.length === 0 ? t.nothingDue : t.practiceDone}</h1>
        <p className="text-muted-foreground">{t.comeBack}</p>
        <Link href="/chapters" className={printButton({ className: "mt-2 w-full md:w-80" })}>
          {t.backToContents}
        </Link>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="brand-bar flex h-14 items-center gap-3 px-4 md:h-16 md:px-8">
        <Link href="/chapters" aria-label={t.closePractice} className="flex h-10 w-10 items-center justify-center rounded-xl text-muted-foreground">
          <X aria-hidden />
        </Link>
        <p className="flex-1 text-center text-sm font-bold text-muted-foreground">
          {t.reviewOf(index + 1, items.length)}
        </p>
        <div className="flex">
          <LanguagePicker />
          <ThemeToggle />
        </div>
      </header>

      <main className="flex-1 px-4 pb-40 pt-2 md:flex md:flex-col md:px-10 md:pt-6">
        <ExerciseView key={item.exercise.id} exercise={item.exercise.exercise} disabled={result !== null} onResponse={setResponse} />
        {failed && (
          <p role="alert" className="mt-4 text-center text-danger-foreground">
            {t.answerNotChecked}
          </p>
        )}
      </main>

      {/* Clipped to the frame like the runner's footer, same width and border (plans 009 and 010). */}
      <footer className="fixed inset-x-0 bottom-0 z-20 mx-auto w-full max-w-md md:bottom-8 md:max-w-[min(var(--frame-w),calc(100%-3rem))] md:overflow-hidden md:rounded-b-3xl md:border-x md:border-b md:border-border xl:bottom-0 xl:overflow-visible xl:rounded-none xl:border-0">
        {result ? (
          <div
            role="status"
            data-result={result.correct ? "correct" : "wrong"}
            className={cn(
              "rounded-t-3xl px-5 pt-5",
              "md:flex md:items-center md:justify-between md:gap-6 md:px-10 md:pt-0",
              "xl:border-t xl:border-border xl:shadow-[0_-10px_24px_-18px_var(--bar-shadow)]",
              // Tint over an opaque base, like the runner's sheet (plan 012).
              result.correct
                ? "bg-background bg-linear-to-b from-success/15 to-success/15"
                : "bg-background bg-linear-to-b from-danger/15 to-danger/15",
            )}
          >
            <div className="md:py-5">
              <p className="text-lg font-extrabold">{result.correct ? t.correct : t.notQuite}</p>
              {!result.correct && (
                <p className="mt-1 text-sm">
                  {t.correctAnswer} <span className="font-bold">{correctAnswerText(item.exercise.exercise)}</span>
                </p>
              )}
            </div>
            <div className="py-4 md:shrink-0 md:py-5">
              <PrintButton
                onClick={() => setIndex((i) => i + 1)}
                className="w-full md:w-auto md:min-w-56 md:px-10"
              >
                {t.continue}
              </PrintButton>
            </div>
          </div>
        ) : (
          <div className="bg-background/95 px-5 py-4 backdrop-blur md:flex md:justify-end md:px-10 md:py-5 xl:border-t xl:border-border xl:shadow-[0_-10px_24px_-18px_var(--bar-shadow)]">
            <PrintButton
              onClick={submit}
              disabled={!response || isEmptyResponse(response) || busy}
              className="w-full md:w-auto md:min-w-56 md:px-10"
            >
              {t.check}
            </PrintButton>
          </div>
        )}
      </footer>
    </div>
  );
}
