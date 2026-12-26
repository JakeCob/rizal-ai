/**
 * Behaviors of the runner state machine, independent of React:
 * - starts on the first vignette beat
 * - a beat with exercise_after runs that exercise before the next beat
 * - after the last beat, remaining exercises run in order, skipping any
 *   already run
 * - checking a correct answer awards xp and enters feedback
 * - checking a wrong answer enters feedback and takes nothing away
 * - any number of wrong answers still reaches the end (D42)
 * - after the last exercise, continue enters "complete" with the xp total
 * - a listen_tap with no audio never runs, attached to a beat or in the tail,
 *   and the progress bar still reaches the end (plan 014 C)
 */
import { describe, expect, it } from "vitest";
import { initialState, progressFraction, reduce, type RunnerState } from "./reducer";
import { MOCK_LESSON } from "@/lib/api/fixtures";
import type { LessonOut } from "@/lib/types.generated";

function run(state: RunnerState, ...actions: Parameters<typeof reduce>[1][]): RunnerState {
  return actions.reduce((s, a) => reduce(s, a), state);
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

  it("runs the exercise attached to a beat before the next beat", () => {
    let s = initialState(MOCK_LESSON);
    s = run(s, { type: "NEXT_BEAT" }); // now on b2, which has exercise_after ex1
    expect(s.beatIndex).toBe(1);
    s = run(s, { type: "NEXT_BEAT" });
    expect(s.phase).toBe("exercise");
    expect(MOCK_LESSON.exercises[s.exerciseIndex!].exercise.key).toBe("ex1");
    s = run(s, correctFor(s), { type: "CHECK" }, { type: "CONTINUE" });
    expect(s.phase).toBe("vignette");
    expect(s.beatIndex).toBe(2);
  });

  it("after the last beat, runs remaining exercises in order and skips ex1", () => {
    let s = initialState(MOCK_LESSON);
    s = run(s, { type: "NEXT_BEAT" }, { type: "NEXT_BEAT" }); // ex1
    s = run(s, correctFor(s), { type: "CHECK" }, { type: "CONTINUE" });
    s = run(s, { type: "NEXT_BEAT" }, { type: "NEXT_BEAT" }); // past b4
    expect(s.phase).toBe("exercise");
    const keys: string[] = [];
    while (s.phase === "exercise") {
      keys.push(MOCK_LESSON.exercises[s.exerciseIndex!].exercise.key);
      s = run(s, correctFor(s), { type: "CHECK" }, { type: "CONTINUE" });
    }
    expect(keys).toEqual(["ex2", "ex3", "ex4", "ex5", "ex6"]);
    expect(s.phase).toBe("complete");
    expect(s.xp).toBe(60);
  });

  it("a correct check awards xp and enters feedback", () => {
    let s = initialState(MOCK_LESSON);
    s = run(s, { type: "NEXT_BEAT" }, { type: "NEXT_BEAT" });
    s = run(s, correctFor(s), { type: "CHECK" });
    expect(s.phase).toBe("feedback");
    expect(s.lastResult).toEqual({ correct: true, exerciseId: MOCK_LESSON.exercises[0].id });
    expect(s.xp).toBe(10);
  });

  it("a wrong check awards nothing", () => {
    let s = initialState(MOCK_LESSON);
    s = run(s, { type: "NEXT_BEAT" }, { type: "NEXT_BEAT" });
    s = run(s, { type: "SET_TOKENS", tokens: ["gabi"] }, { type: "CHECK" });
    expect(s.phase).toBe("feedback");
    expect(s.lastResult?.correct).toBe(false);
    expect(s.xp).toBe(0);
  });

  it("completes even when every answer is wrong", () => {
    let s = initialState(MOCK_LESSON);
    for (let i = 0; i < 40 && s.phase !== "complete"; i++) {
      if (s.phase === "vignette") s = run(s, { type: "NEXT_BEAT" });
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
    let s = initialState(MOCK_LESSON);
    s = run(s, { type: "NEXT_BEAT" }, { type: "NEXT_BEAT" });
    const before = s;
    s = run(s, { type: "CHECK" });
    expect(s).toBe(before);
  });

  it("records every result for the completion summary", () => {
    let s = initialState(MOCK_LESSON);
    s = run(s, { type: "NEXT_BEAT" }, { type: "NEXT_BEAT" });
    s = run(s, { type: "SET_TOKENS", tokens: ["gabi"] }, { type: "CHECK" }, { type: "CONTINUE" });
    s = run(s, { type: "NEXT_BEAT" }, { type: "NEXT_BEAT" });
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
