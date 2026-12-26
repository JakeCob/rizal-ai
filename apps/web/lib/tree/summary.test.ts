/**
 * Behaviors:
 * - nextLesson returns the single active lesson in path order, with its unit,
 *   or null when no lesson is active (every lesson done, or none unlocked)
 * - bookAndPart splits "Noli Me Tangere: San Diego"; partLabel spells "Part two"
 * - chaptersRead counts distinct Noli chapters of the written lessons
 * - isWritten and allRead tell a stub from a locked chapter
 * - currentUnitId is the unit holding the active lesson, else the first
 *   unit, else null for an empty tree
 */
import { describe, expect, it } from "vitest";
import { MOCK_TREE } from "@/lib/api/fixtures";
import type { Tree, TreeLesson, TreeUnit } from "@/lib/types.generated";
import { allRead, bookAndPart, chaptersRead, currentUnitId, isWritten, nextLesson, partLabel } from "./summary";

function lesson(id: string, status: TreeLesson["status"]): TreeLesson {
  return { id, slug: id, title: `Lesson ${id}`, order_index: 0, status, xp_reward: 10, estimated_minutes: 3, chapters: [], published: true };
}

function unit(id: string, lessons: TreeLesson[]): TreeUnit {
  return { id, slug: id, title: `Unit ${id}`, order_index: 1, lessons };
}

describe("nextLesson", () => {
  it("returns the active lesson and its unit", () => {
    const next = nextLesson(MOCK_TREE);
    expect(next?.lesson.title).toBe("Placeholder: the dinner at Capitan Tiago's");
    expect(next?.unit.id).toBe(MOCK_TREE.units[0].id);
  });

  it("finds the active lesson in a later unit", () => {
    const tree: Tree = {
      units: [unit("u1", [lesson("a", "done"), lesson("b", "done")]), unit("u2", [lesson("c", "active"), lesson("d", "locked")])],
    };
    expect(nextLesson(tree)?.lesson.id).toBe("c");
    expect(nextLesson(tree)?.unit.id).toBe("u2");
  });

  it("returns null when every lesson is done", () => {
    const tree: Tree = { units: [unit("u1", [lesson("a", "done"), lesson("b", "done")])] };
    expect(nextLesson(tree)).toBeNull();
  });

  it("returns null for an empty tree", () => {
    expect(nextLesson({ units: [] })).toBeNull();
  });
});

describe("bookAndPart", () => {
  it("splits a unit title into its book and its part", () => {
    expect(bookAndPart("Noli Me Tangere: San Diego")).toEqual({ book: "Noli Me Tangere", part: "San Diego" });
  });

  it("keeps a title with no book as the part", () => {
    expect(bookAndPart("San Diego")).toEqual({ book: null, part: "San Diego" });
  });
});

describe("partLabel", () => {
  it("spells the number out up to ten, then uses digits", () => {
    expect([1, 3, 10, 11].map(partLabel)).toEqual(["Part one", "Part three", "Part ten", "Part 11"]);
  });
});

describe("chaptersRead", () => {
  const read = (id: string, status: TreeLesson["status"], chapters: number[], published = true) => ({ ...lesson(id, status), chapters, published });

  it("counts a chapter once, and only when every lesson on it is done", () => {
    const units = [
      unit("u1", [read("a", "done", [1, 2]), read("b", "active", [2, 3])]),
      unit("u2", [read("c", "locked", [10]), read("d", "locked", [24], false)]),
    ];
    expect(chaptersRead(units)).toEqual({ read: 1, total: 4 });
  });

  it("is 0 of 0 with nothing written, or from an API that sends no chapters", () => {
    expect(chaptersRead([])).toEqual({ read: 0, total: 0 });
    const old = { ...lesson("a", "done"), chapters: undefined, published: undefined } as unknown as TreeLesson;
    expect(chaptersRead([unit("u1", [old])])).toEqual({ read: 0, total: 0 });
  });
});

describe("isWritten and allRead", () => {
  it("treats a lesson as written unless the API says it is not", () => {
    expect(isWritten(lesson("a", "locked"))).toBe(true);
    expect(isWritten({ ...lesson("a", "locked"), published: false })).toBe(false);
    expect(isWritten({ ...lesson("a", "locked"), published: undefined } as unknown as TreeLesson)).toBe(true);
  });

  it("is all read when every written lesson is done, stubs aside", () => {
    const stub = { ...lesson("z", "locked"), published: false };
    expect(allRead([unit("u1", [lesson("a", "done"), stub])])).toBe(true);
    expect(allRead([unit("u1", [lesson("a", "done"), lesson("b", "locked")])])).toBe(false);
    expect(allRead([unit("u1", [stub])])).toBe(false);
  });
});

describe("currentUnitId", () => {
  it("is the unit holding the active lesson", () => {
    const units = [unit("u1", [lesson("a", "done")]), unit("u2", [lesson("b", "active")])];
    expect(currentUnitId(units)).toBe("u2");
  });

  it("falls back to the first unit when no lesson is active", () => {
    const units = [unit("u1", [lesson("a", "done")]), unit("u2", [lesson("b", "locked")])];
    expect(currentUnitId(units)).toBe("u1");
  });

  it("is null for no units", () => {
    expect(currentUnitId([])).toBeNull();
  });
});
