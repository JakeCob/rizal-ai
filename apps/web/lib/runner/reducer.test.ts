/**
 * Behaviors of the runner state machine, independent of React:
 * - starts on the first vignette beat
 * - the beats play in order; a beat's exercise_after does not interrupt them
 * - after the last beat comes the choice, and START_QUIZ runs every exercise
 *   in order (plan 019)
 * - checking a correct answer awards xp and enters feedback
 * - checking a wrong answer enters feedback and takes nothing away
 * - any number of wrong answers still reaches the end (D42)
 * - after the last exercise, continue enters "complete" with the xp total
 * - a listen_tap with no audio never runs, attached to a beat or not, and the
 *   progress bar still reaches the end (plan 014 C)
 */
import { describe, expect, it } from "vitest";
import { initialState, progressFraction, reduce, type RunnerState } from "./reducer";
import { MOCK_LESSON } from "@/lib/api/fixtures";
import type { LessonOut } from "@/lib/types.generated";

function run(state: RunnerState, ...actions: Parameters<typeof reduce>[1][]): RunnerState {
  return actions.reduce((s, a) => reduce(s, a), state);
}

/** Read the story to its end and take the quiz: the first exercise is up. */
function toQuiz(lesson: LessonOut = MOCK_LESSON): RunnerState {
  return run(initialState(lesson), ...lesson.vignette.map(() => ({ type: "NEXT_BEAT" as const })), { type: "START_QUIZ" });
}

const correctFor = (state: RunnerState) => {
  const ex = MOCK_LESSON.exercises[state.exerciseIndex!].exercise;
  return ex.type === "comprehension_mc"
    ? { type: "CHOOSE_OPTION" as const, index: ex.correct_index }
    : { type: "SET_TOKENS" as const, tokens: ex.answer_tokens };
};

describe("runner reducer", () => {
  it("starts on the first beat with zero xp", () => {
    const s = initialState(MOCK_LESSON);
    expect(s.phase).toBe("vignette");
    expect(s.beatIndex).toBe(0);
    expect(s.xp).toBe(0);
  });

  it("does not run the exercise attached to a beat before the next beat", () => {
    let s = initialState(MOCK_LESSON);
    s = run(s, { type: "NEXT_BEAT" }); // now on b2, which has exercise_after ex1
    expect(s.beatIndex).toBe(1);
    expect(MOCK_LESSON.vignette[1].exercise_after).toBe("ex1");
    s = run(s, { type: "NEXT_BEAT" });
    expect(s.phase).toBe("vignette");
    expect(s.beatIndex).toBe(2);
    expect(s.exerciseIndex).toBeNull();
  });

  it("after the last beat and the choice, the quiz starts on ex1", () => {
    let s = initialState(MOCK_LESSON);
    s = run(s, { type: "NEXT_BEAT" }, { type: "NEXT_BEAT" }, { type: "NEXT_BEAT" }, { type: "NEXT_BEAT" }); // past b4
    expect(s.phase).toBe("choice");
    s = run(s, { type: "START_QUIZ" });
    expect(s.phase).toBe("exercise");
    expect(MOCK_LESSON.exercises[s.exerciseIndex!].exercise.key).toBe("ex1");
  });

  it("a correct check awards xp and enters feedback", () => {
    let s = toQuiz();
    s = run(s, correctFor(s), { type: "CHECK" });
    expect(s.phase).toBe("feedback");
    expect(s.lastResult).toEqual({ correct: true, exerciseId: MOCK_LESSON.exercises[0].id });
    expect(s.xp).toBe(10);
  });

  it("a wrong check awards nothing", () => {
    let s = toQuiz();
    s = run(s, { type: "SET_TOKENS", tokens: ["gabi"] }, { type: "CHECK" });
    expect(s.phase).toBe("feedback");
    expect(s.lastResult?.correct).toBe(false);
    expect(s.xp).toBe(0);
  });

  it("completes even when every answer is wrong", () => {
    let s = initialState(MOCK_LESSON);
    for (let i = 0; i < 40 && s.phase !== "complete"; i++) {
      if (s.phase === "vignette") s = run(s, { type: "NEXT_BEAT" });
      else if (s.phase === "choice") s = run(s, { type: "START_QUIZ" });
      else {
        const ex = MOCK_LESSON.exercises[s.exerciseIndex!].exercise;
        const wrong =
          ex.type === "comprehension_mc"
            ? { type: "CHOOSE_OPTION" as const, index: (ex.correct_index + 1) % ex.options.length }
            : { type: "SET_TOKENS" as const, tokens: ["mali"] };
        s = run(s, wrong, { type: "CHECK" }, { type: "CONTINUE" });
      }
    }
    expect(s.phase).toBe("complete");
    expect(s.results).toHaveLength(6);
    expect(s.results.some((r) => r.correct)).toBe(false);
  });

  it("CHECK without a response is a no-op", () => {
    let s = toQuiz();
    expect(s.phase).toBe("exercise");
    const before = s;
    s = run(s, { type: "CHECK" });
    expect(s).toBe(before);
  });

  it("records every result for the completion summary", () => {
    let s = toQuiz();
    s = run(s, { type: "SET_TOKENS", tokens: ["gabi"] }, { type: "CHECK" }, { type: "CONTINUE" });
    while (s.phase === "exercise") {
      s = run(s, correctFor(s), { type: "CHECK" }, { type: "CONTINUE" });
    }
    expect(s.results).toHaveLength(6);
    expect(s.results.filter((r) => r.correct)).toHaveLength(5);
    expect(s.xp).toBe(50);
  });
});

describe("a listen_tap with no audio (plan 014 C)", () => {
  function silent(attachToBeat: boolean): LessonOut {
    return {
      ...MOCK_LESSON,
      vignette: MOCK_LESSON.vignette.map((b) => (attachToBeat && b.line_id === "b3" ? { ...b, exercise_after: "ex3" } : b)),
      exercises: MOCK_LESSON.exercises.map((e) =>
        e.exercise.type === "listen_tap" ? { ...e, exercise: { ...e.exercise, audio_url: null } } : e,
      ),
    };
  }

  function playAll(lesson: LessonOut) {
    let s = initialState(lesson);
    const keys: string[] = [];
    for (let i = 0; i < 40 && s.phase !== "complete"; i++) {
      if (s.phase === "vignette") s = run(s, { type: "NEXT_BEAT" });
      else if (s.phase === "choice") s = run(s, { type: "START_QUIZ" });
      else {
        keys.push(lesson.exercises[s.exerciseIndex!].exercise.key);
        s = run(s, correctFor(s), { type: "CHECK" }, { type: "CONTINUE" });
      }
    }
    return { s, keys };
  }

  it.each([false, true])("is skipped and the lesson still completes (attached to a beat: %s)", (attached) => {
    const { s, keys } = playAll(silent(attached));
    expect(s.phase).toBe("complete");
    expect(keys).toEqual(["ex1", "ex2", "ex4", "ex5", "ex6"]);
    expect(s.results).toHaveLength(5);
    expect(progressFraction(s)).toBe(1);
  });

  it("still runs when it has audio", () => {
    expect(playAll(MOCK_LESSON).keys).toContain("ex3");
  });
});

describe("the quiz is optional (plan 019)", () => {
  const readStory = (s: RunnerState) => run(s, ...MOCK_LESSON.vignette.map(() => ({ type: "NEXT_BEAT" as const })));

  it("reads the whole story without stopping for an exercise, then offers the choice", () => {
    let s = initialState(MOCK_LESSON);
    for (let i = 1; i < MOCK_LESSON.vignette.length; i++) {
      s = run(s, { type: "NEXT_BEAT" });
      expect(s.phase).toBe("vignette");
      expect(s.beatIndex).toBe(i);
    }
    s = run(s, { type: "NEXT_BEAT" });
    expect(s.phase).toBe("choice");
    expect(s.results).toHaveLength(0);
  });

  it("START_QUIZ runs every exercise in order to the end", () => {
    let s = run(readStory(initialState(MOCK_LESSON)), { type: "START_QUIZ" });
    const keys: string[] = [];
    while (s.phase === "exercise") {
      keys.push(MOCK_LESSON.exercises[s.exerciseIndex!].exercise.key);
      s = run(s, correctFor(s), { type: "CHECK" }, { type: "CONTINUE" });
    }
    expect(keys).toEqual(["ex1", "ex2", "ex3", "ex4", "ex5", "ex6"]);
    expect(s.phase).toBe("complete");
    expect(s.xp).toBe(60);
  });

  it("START_QUIZ does nothing outside the choice", () => {
    const s = initialState(MOCK_LESSON);
    expect(run(s, { type: "START_QUIZ" })).toBe(s);
  });

  it("a lesson with no exercise that can be played still ends on the choice, with no quiz to take", () => {
    const s = readStory(initialState({ ...MOCK_LESSON, exercises: [] }));
    expect(s.phase).toBe("choice");
    expect(run(s, { type: "START_QUIZ" })).toBe(s);
  });

  it("with the quiz option starts on the first exercise, with no story and no choice (plan 021)", () => {
    const s = initialState(MOCK_LESSON, { quiz: true });
    expect(s.phase).toBe("exercise");
    expect(MOCK_LESSON.exercises[s.exerciseIndex!].exercise.key).toBe("ex1");
    expect(s.response).toBeNull();
    expect(s.xp).toBe(0);
    expect(progressFraction(s)).toBe(0);
  });

  it("with the quiz option skips an exercise that cannot be played", () => {
    const unplayable = MOCK_LESSON.exercises.map((e) => e.exercise.key).filter((k) => initialState(MOCK_LESSON).ranKeys.includes(k));
    const s = initialState(MOCK_LESSON, { quiz: true });
    expect(unplayable).not.toContain(MOCK_LESSON.exercises[s.exerciseIndex!].exercise.key);
  });

  it("with the quiz option the quiz still runs to the end", () => {
    let s = initialState(MOCK_LESSON, { quiz: true });
    while (s.phase !== "complete") s = run(s, correctFor(s), { type: "CHECK" }, { type: "CONTINUE" });
    expect(s.xp).toBe(60);
    expect(progressFraction(s)).toBe(1);
  });

  it("with the quiz option and nothing to play, starts on the story as usual", () => {
    const none: LessonOut = { ...MOCK_LESSON, exercises: [] };
    expect(initialState(none, { quiz: true })).toEqual(initialState(none));
    expect(initialState(none, { quiz: true }).phase).toBe("vignette");
  });

  it("without the option, or with it false, starts on the story", () => {
    expect(initialState(MOCK_LESSON, { quiz: false })).toEqual(initialState(MOCK_LESSON));
    expect(initialState(MOCK_LESSON, {}).phase).toBe("vignette");
  });
});
