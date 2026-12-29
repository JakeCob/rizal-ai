/**
 * The runner state machine. Pure, so it is tested without React and the
 * component is a thin shell around it.
 *
 * Flow: vignette beats in order, with no exercise in between. After the last
 * beat comes the choice (plan 019): the chapter is read, and the quiz is
 * optional. START_QUIZ plays every exercise in order. A beat's exercise_after
 * is still in the lesson contract, but it no longer interrupts the story. A
 * listen_tap with no audio counts as already run, so it never shows (plan
 * 014 C). Wrong answers cost nothing (D42): the API
 * schedules them for review. Nothing here talks to the network.
 */
import type { LessonOut } from "@/lib/types.generated";
import { grade, isEmptyResponse, type ExerciseResponse } from "./grade";
import { isPlayable } from "./playable";

export type Phase = "vignette" | "choice" | "exercise" | "feedback" | "complete";

export interface Result {
  exerciseId: string;
  correct: boolean;
}

export interface RunnerState {
  lesson: LessonOut;
  phase: Phase;
  beatIndex: number;
  exerciseIndex: number | null;
  ranKeys: string[];
  xp: number;
  response: ExerciseResponse | null;
  results: Result[];
  lastResult: Result | null;
}

export type RunnerAction =
  | { type: "NEXT_BEAT" }
  | { type: "START_QUIZ" }
  | { type: "SET_TOKENS"; tokens: string[] }
  | { type: "CHOOSE_OPTION"; index: number }
  | { type: "CHECK" }
  | { type: "CONTINUE" };

/**
 * Where a lesson starts. With `quiz` (the deep link from the quiz page, plan
 * 021) it starts on the first exercise, skipping the story and the choice; a
 * lesson with nothing to play starts as usual.
 */
export function initialState(lesson: LessonOut, { quiz = false }: { quiz?: boolean } = {}): RunnerState {
  const hasVignette = lesson.vignette.length > 0;
  const base: RunnerState = {
    lesson,
    phase: "vignette",
    beatIndex: 0,
    exerciseIndex: null,
    ranKeys: lesson.exercises.filter((e) => !isPlayable(e)).map((e) => e.exercise.key),
    xp: 0,
    response: null,
    results: [],
    lastResult: null,
  };
  const first = quiz ? nextUnrunIndex(base) : null;
  if (first !== null) return enterExercise(base, first);
  return hasVignette ? base : enterTail(base);
}

function nextUnrunIndex(state: RunnerState): number | null {
  const idx = state.lesson.exercises.findIndex((e) => !state.ranKeys.includes(e.exercise.key));
  return idx === -1 ? null : idx;
}

function enterExercise(state: RunnerState, exerciseIndex: number): RunnerState {
  return { ...state, phase: "exercise", exerciseIndex, response: null };
}

/** Start the remaining exercises, or finish if none are left. */
function enterTail(state: RunnerState): RunnerState {
  const next = nextUnrunIndex(state);
  if (next === null) return { ...state, phase: "complete", exerciseIndex: null };
  return enterExercise(state, next);
}

function nextBeat(state: RunnerState): RunnerState {
  if (state.beatIndex + 1 < state.lesson.vignette.length) {
    return { ...state, beatIndex: state.beatIndex + 1 };
  }
  return { ...state, phase: "choice" };
}

/** Whether the lesson has an exercise left to play, so the choice can offer the quiz. */
export function hasQuiz(state: RunnerState): boolean {
  return nextUnrunIndex(state) !== null;
}

function startQuiz(state: RunnerState): RunnerState {
  const next = nextUnrunIndex(state);
  return next === null ? state : enterExercise(state, next);
}

function check(state: RunnerState): RunnerState {
  if (state.exerciseIndex === null || isEmptyResponse(state.response)) return state;
  const item = state.lesson.exercises[state.exerciseIndex];
  const correct = grade(item.exercise, state.response as ExerciseResponse);
  const result: Result = { exerciseId: item.id, correct };
  return {
    ...state,
    phase: "feedback",
    xp: correct ? state.xp + item.exercise.xp : state.xp,
    results: [...state.results, result],
    lastResult: result,
  };
}

function afterFeedback(state: RunnerState): RunnerState {
  const item = state.exerciseIndex === null ? null : state.lesson.exercises[state.exerciseIndex];
  const ranKeys = item ? [...state.ranKeys, item.exercise.key] : state.ranKeys;
  return enterTail({ ...state, ranKeys, exerciseIndex: null, response: null });
}

export function reduce(state: RunnerState, action: RunnerAction): RunnerState {
  switch (action.type) {
    case "NEXT_BEAT":
      return state.phase === "vignette" ? nextBeat(state) : state;
    case "START_QUIZ":
      return state.phase === "choice" ? startQuiz(state) : state;
    case "SET_TOKENS":
      return state.phase === "exercise" ? { ...state, response: { tokens: action.tokens } } : state;
    case "CHOOSE_OPTION":
      return state.phase === "exercise" ? { ...state, response: { optionIndex: action.index } } : state;
    case "CHECK":
      return state.phase === "exercise" ? check(state) : state;
    case "CONTINUE":
      return state.phase === "feedback" ? afterFeedback(state) : state;
    default:
      return state;
  }
}

export function progressFraction(state: RunnerState): number {
  const total = state.lesson.exercises.filter(isPlayable).length;
  if (total === 0) return state.phase === "complete" ? 1 : 0;
  return state.results.length / total;
}
