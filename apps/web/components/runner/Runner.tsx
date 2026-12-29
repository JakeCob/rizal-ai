"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { X } from "lucide-react";
import { ReflectionCard } from "@/components/card/ReflectionCard";
import { BarongPair } from "@/components/motif/BarongPair";
import { Divider } from "@/components/motif/Divider";
import { Sun } from "@/components/motif/Sun";
import { LanguagePicker } from "@/components/LanguagePicker";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { FeedbackLink } from "@/components/FeedbackLink";
import { PrintButton, printButton } from "@/components/ui/print-button";
import { Progress } from "@/components/ui/progress";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { getApiClient } from "@/lib/api";
import type { ApiClient } from "@/lib/api/client";
import { correctAnswerText, grade, isEmptyResponse, type ExerciseResponse } from "@/lib/runner/grade";
import { isPlayable } from "@/lib/runner/playable";
import { hasQuiz, initialState, progressFraction, reduce } from "@/lib/runner/reducer";
import type { CompleteOut, LessonOut, ReflectionOut } from "@/lib/types.generated";
import { ExerciseView, scrollWindowToTop } from "./ExerciseView";
import { useShortcuts } from "./useShortcuts";
import { VignettePlayer } from "./VignettePlayer";

/**
 * The exercise runner. The whole lesson is in memory, so every transition is
 * local state (DECISIONS.md D14). Network happens at four edges only: the
 * reflection is prefetched on mount, the end of the story records the chapter
 * as read, each Check posts an attempt without waiting, and the last exercise
 * triggers one completion call (D15).
 *
 * The quiz is optional (plan 019). The story plays straight through; its end
 * is a screen with two ways on: the quiz, or the next chapter. Reading alone
 * is what marks the chapter done and opens the next one.
 */
export function Runner({
  lesson,
  api,
  onCompleted,
  onRead,
  nextHref = null,
  startAtQuiz = false,
}: {
  lesson: LessonOut;
  api?: ApiClient;
  onCompleted?: (result: CompleteOut) => void;
  /** Called once the server has recorded the chapter as read. */
  onRead?: () => void;
  /** The next chapter's address; null on the last chapter, or while it is not known. */
  nextHref?: string | null;
  /** Start on the first exercise, with no story and no choice: the link from the quiz page (plan 021), which is also where the X and the end screen then lead. Read once, on mount. */
  startAtQuiz?: boolean;
}) {
  const t = useT();
  // A quiz opened from the quiz page closes and ends there; a chapter opened from the contents, at the contents.
  const home = startAtQuiz ? "/quiz" : "/chapters";
  const client = useMemo(() => api ?? getApiClient(), [api]);
  const [state, dispatch] = useReducer(reduce, lesson, (l: LessonOut) => initialState(l, { quiz: startAtQuiz }));
  const [reflection, setReflection] = useState<ReflectionOut | null>(null);
  const [completion, setCompletion] = useState<CompleteOut | null>(null);
  const [completionFailed, setCompletionFailed] = useState(false);
  const exerciseStartedAt = useRef<number>(Date.now());
  const completedOnce = useRef(false);
  const [read, setRead] = useState<"pending" | "saved" | "failed">("pending");
  const readOnce = useRef(false);

  useEffect(() => {
    let cancelled = false;
    client
      .getReflection(lesson.id)
      .then((r) => !cancelled && setReflection(r))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [client, lesson.id]);

  useEffect(() => {
    exerciseStartedAt.current = Date.now();
  }, [state.exerciseIndex]);

  useEffect(() => {
    if (state.phase !== "complete" || completedOnce.current) return;
    completedOnce.current = true;
    client
      .completeLesson(lesson.id)
      .then((result) => {
        setCompletion(result);
        onCompleted?.(result);
      })
      .catch(() => setCompletionFailed(true));
  }, [state.phase, client, lesson.id, onCompleted]);

  // The story's end is what marks the chapter read, quiz or no quiz.
  useEffect(() => {
    if (state.phase !== "choice" || readOnce.current) return;
    readOnce.current = true;
    client
      .markRead(lesson.id)
      .then(() => {
        setRead("saved");
        onRead?.();
      })
      .catch(() => setRead("failed"));
  }, [state.phase, client, lesson.id, onRead]);

  const onResponse = useCallback((response: ExerciseResponse) => {
    if ("tokens" in response) dispatch({ type: "SET_TOKENS", tokens: response.tokens });
    else dispatch({ type: "CHOOSE_OPTION", index: response.optionIndex });
  }, []);

  const current = state.exerciseIndex === null ? null : lesson.exercises[state.exerciseIndex];
  const canCheck = !isEmptyResponse(state.response);

  const check = () => {
    if (!current || isEmptyResponse(state.response) || state.response === null) return;
    const correct = grade(current.exercise, state.response);
    client
      .postAttempt({
        exercise_id: current.id,
        correct,
        response: state.response,
        duration_ms: Math.max(0, Date.now() - exerciseStartedAt.current),
      })
      .catch(() => undefined);
    dispatch({ type: "CHECK" });
  };

  // Enter does what the footer button shows: Continue, Check, Continue.
  // Digits and Backspace belong to the exercise (ExerciseView).
  useShortcuts({
    onEnter: () => {
      if (state.phase === "vignette") dispatch({ type: "NEXT_BEAT" });
      else if (state.phase === "exercise") check();
      else if (state.phase === "feedback") dispatch({ type: "CONTINUE" });
    },
  });

  if (state.phase === "choice") {
    return (
      <StoryEnd
        read={read}
        questions={hasQuiz(state) ? lesson.exercises.filter(isPlayable).length : 0}
        onQuiz={() => dispatch({ type: "START_QUIZ" })}
        nextHref={nextHref}
        reflection={reflection}
      />
    );
  }
  if (state.phase === "complete") {
    return (
      <EndScreen
        title={t.lessonComplete}
        xp={completion?.xp_earned ?? state.xp}
        completion={completion ? "saved" : completionFailed ? "failed" : "pending"}
        correct={state.results.filter((r) => r.correct).length}
        total={state.results.length}
        note={completionFailed ? t.notSaved : null}
        reflection={reflection}
        back={{ href: home, label: startAtQuiz ? t.backToQuizzes : t.backToContents }}
      />
    );
  }
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="brand-bar flex h-14 items-center gap-3 px-4 md:h-16 md:px-8">
        <Link href={home} aria-label={t.closeLesson} className="flex h-10 w-10 items-center justify-center rounded-xl text-muted-foreground">
          <X aria-hidden />
        </Link>
        <Progress value={progressFraction(state) * 100} aria-label={t.lessonProgress} className="h-4 flex-1" />
        <div className="flex">
          <LanguagePicker />
          <ThemeToggle />
        </div>
      </header>

      <main className="flex-1 overflow-y-auto px-4 pb-40 pt-2 md:flex md:flex-col md:px-10 md:pt-6">
        {state.phase === "vignette" && (
          <VignettePlayer beats={lesson.vignette} revealed={state.beatIndex} vocab={lesson.target_vocab} />
        )}
        {/* The garland closes the story on its final beat, like a printed section end (plan 013). */}
        {state.phase === "vignette" && state.beatIndex === lesson.vignette.length - 1 && <Divider className="mt-4" />}
        {(state.phase === "exercise" || state.phase === "feedback") && current && (
          <ExerciseView key={current.id} exercise={current.exercise} disabled={state.phase === "feedback"} onResponse={onResponse} />
        )}
      </main>

      {/* From md up the column is a framed card that ends 2rem above the
          viewport (app/layout.tsx), so the footer ends there too (plan 009).
          Its width is the frame's own expression, --frame-w or the viewport less
          the body's 3rem gutters (less any classic scrollbar, which 100%
          already excludes), and it redraws the frame's border so the card
          edge runs on beside it (plan 010). */}
      <footer className="fixed inset-x-0 bottom-0 z-20 mx-auto w-full max-w-md md:bottom-8 md:max-w-[min(var(--frame-w),calc(100%-3rem))] md:overflow-hidden md:rounded-b-3xl md:border-x md:border-b md:border-border xl:bottom-0 xl:overflow-visible xl:rounded-none xl:border-0">
        {state.phase === "feedback" && current && state.lastResult && (
          <div
            role="status"
            data-result={state.lastResult.correct ? "correct" : "wrong"}
            className={cn(
              "animate-in slide-in-from-bottom-4 fade-in duration-300 rounded-t-3xl px-5 pt-5",
              "md:flex md:items-center md:justify-between md:gap-6 md:px-10 md:pt-0",
              "xl:border-t xl:border-border xl:shadow-[0_-10px_24px_-18px_var(--bar-shadow)]",
              // The tint is a gradient layer over an opaque page-colored base, so
              // nothing scrolled under the fixed sheet shows through (plan 012).
              state.lastResult.correct
                ? "bg-background bg-linear-to-b from-success/15 to-success/15 text-success-foreground"
                : "bg-background bg-linear-to-b from-danger/15 to-danger/15 text-danger-foreground",
            )}
          >
            {state.lastResult.correct ? (
              <p className="text-lg font-extrabold md:py-5">{t.correct} +{current.exercise.xp} XP</p>
            ) : (
              <div className="md:py-5">
                <p className="text-lg font-extrabold">{t.notQuite}</p>
                <p className="mt-1 text-sm">
                  {t.correctAnswer} <span className="font-bold">{correctAnswerText(current.exercise)}</span>
                </p>
                {current.exercise.type === "comprehension_mc" && current.exercise.explanation && (
                  <p className="mt-1 text-sm text-muted-foreground">{current.exercise.explanation}</p>
                )}
              </div>
            )}
            <div className="py-4 md:shrink-0 md:py-5">
              <BigButton onClick={() => dispatch({ type: "CONTINUE" })} tone={state.lastResult.correct ? "success" : "danger"}>
                {t.continue}
              </BigButton>
            </div>
          </div>
        )}
        {state.phase === "vignette" && (
          <div className="bg-background/95 px-5 py-4 backdrop-blur md:flex md:justify-end md:px-10 md:py-5 xl:border-t xl:border-border xl:shadow-[0_-10px_24px_-18px_var(--bar-shadow)]">
            <BigButton onClick={() => dispatch({ type: "NEXT_BEAT" })}>{t.continue}</BigButton>
          </div>
        )}
        {state.phase === "exercise" && (
          <div className="bg-background/95 px-5 py-4 backdrop-blur md:flex md:justify-end md:px-10 md:py-5 xl:border-t xl:border-border xl:shadow-[0_-10px_24px_-18px_var(--bar-shadow)]">
            <BigButton onClick={check} disabled={!canCheck}>
              {t.check}
            </BigButton>
          </div>
        )}
      </footer>
    </div>
  );
}

function BigButton({
  children,
  onClick,
  disabled = false,
  tone = "primary",
}: {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  tone?: "primary" | "success" | "danger";
}) {
  return (
    <PrintButton tone={tone} onClick={onClick} disabled={disabled} className="w-full md:w-auto md:min-w-56 md:px-10">
      {children}
    </PrintButton>
  );
}

/** The end of the story: the chapter is read, and the quiz is a choice. */
function StoryEnd({
  read,
  questions,
  onQuiz,
  nextHref,
  reflection,
}: {
  /** Whether the server has recorded the chapter as read; the browser tests wait on it. */
  read: "pending" | "saved" | "failed";
  /** How many questions the quiz has; 0 when there is none to take. */
  questions: number;
  onQuiz: () => void;
  nextHref: string | null;
  reflection: ReflectionOut | null;
}) {
  const t = useT();
  useEffect(() => {
    scrollWindowToTop();
  }, []);

  return (
    <div data-read={read} className="relative flex min-h-dvh flex-col gap-6 px-5 pb-10 pt-10 md:px-10 md:pt-14">
      <LanguagePicker className="absolute top-1.5 right-3 z-10 md:top-3 md:right-6" />
      <div className="flex flex-col items-center gap-3 text-center">
        <BarongPair className="h-16 w-24 shrink-0 text-foreground/80" />
        <h1 className="font-serif text-3xl font-bold lg:text-4xl">{t.chapterRead}</h1>
        {read === "failed" && (
          <p role="alert" className="text-sm text-danger-foreground">
            {t.readNotSaved}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-3 md:mx-auto md:w-80">
        {questions > 0 && (
          <PrintButton onClick={onQuiz} className="w-full">
            {t.takeQuiz(questions)}
          </PrintButton>
        )}
        <Link href={nextHref ?? "/chapters"} className={printButton({ tone: questions > 0 ? "plain" : "primary", className: "w-full" })}>
          {nextHref ? t.nextChapter : t.backToContents}
        </Link>
        {questions > 0 && <p className="text-center text-sm text-muted-foreground">{t.quizOptional}</p>}
      </div>

      {reflection && (
        <>
          <Divider />
          <ReflectionCard data={reflection} />
        </>
      )}
      <FeedbackLink />
    </div>
  );
}

function EndScreen({
  title,
  xp,
  completion,
  correct,
  total,
  note,
  reflection,
  back,
}: {
  title: string;
  xp: number;
  /** Whether the server has recorded the lesson; the browser tests wait on it. */
  completion: "pending" | "saved" | "failed";
  correct: number;
  total: number;
  note: string | null;
  reflection: ReflectionOut | null;
  /** Where the screen's one link leads, and what it says. */
  back: { href: string; label: string };
}) {
  const t = useT();
  // The end screen opens at the top.
  useEffect(() => {
    scrollWindowToTop();
  }, []);

  return (
    <div data-completion={completion} className="relative flex min-h-dvh flex-col gap-6 px-5 pb-10 pt-10 md:px-10 md:pt-14">
      <LanguagePicker className="absolute top-1.5 right-3 z-10 md:top-3 md:right-6" />
      {/* isolate keeps the sun's -z-10 inside this group, so the column's own
          background (the framed card from md) does not paint over it. */}
      <div className="relative isolate flex flex-col items-center gap-3 text-center">
        {/* The barong and baro't saya pair (plan 013): above the title on phones, to its left from lg.  */}
        <div className="flex flex-col items-center gap-3 lg:flex-row lg:gap-5">
          <BarongPair className="h-16 w-24 shrink-0 text-foreground/80" />
          <h1 className="font-serif text-3xl font-bold lg:text-4xl">{title}</h1>
        </div>
        <p className="relative text-5xl font-extrabold text-gold lg:text-6xl">
          {/* Centered behind the score, a glow rather than a stamp: a radial mask
              (farthest-corner, so the ray tips keep about a fifth of the
              opacity) fades it toward the rays. Accent gold at 25% in light; in dark
              the warm dark gold at 60%, since gold at a low opacity turns olive
              on navy. Text over it stays at 4.5:1 (EndScreenSun.test.tsx). */}
          <Sun className="pointer-events-none absolute left-1/2 top-1/2 -z-10 size-40 -translate-x-1/2 -translate-y-1/2 text-accent opacity-25 mask-circle mask-radial-from-30% mask-radial-to-75% dark:text-highlight dark:opacity-60" />
          {xp} XP
        </p>
        <p className="text-muted-foreground">
          {t.xOfYCorrect(correct, total)}
        </p>
        {correct < total && (
          <p className="text-sm text-muted-foreground">{t.nothingLost}</p>
        )}
        {note && <p className="text-sm text-danger-foreground">{note}</p>}
      </div>

      {reflection && (
        <>
          <Divider />
          <ReflectionCard data={reflection} />
        </>
      )}

      <Link
        href={back.href}
        className={printButton({ className: "w-full md:mx-auto md:w-80" })}
      >
        {back.label}
      </Link>
      <FeedbackLink className="-mt-3" />
    </div>
  );
}
