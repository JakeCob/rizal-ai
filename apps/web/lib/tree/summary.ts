import type { Tree, TreeLesson, TreeUnit } from "@/lib/types.generated";

/**
 * Pure summaries of the tree for the desktop columns (plan 010). They read
 * the tree the page already has, so the columns cost no request (D14).
 */

export type NextLesson = { unit: TreeUnit; lesson: TreeLesson };

/** The API marks at most one lesson active, in path order; that is the next one. */
export function nextLesson(tree: Tree): NextLesson | null {
  for (const unit of tree.units) {
    const lesson = unit.lessons.find((l) => l.status === "active");
    if (lesson) return { unit, lesson };
  }
  return null;
}

/** "Noli Me Tangere: San Diego" is the book and the part's own name. */
export function bookAndPart(title: string): { book: string | null; part: string } {
  const at = title.indexOf(": ");
  return at < 0 ? { book: null, part: title } : { book: title.slice(0, at), part: title.slice(at + 2) };
}

const NUMBER_WORDS = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];

/** A unit's place in the book: Part one, Part two. */
export function partLabel(n: number): string {
  return `Part ${NUMBER_WORDS[n - 1] ?? n}`;
}

/** False only for a stub the API says is not published. */
export function isWritten(lesson: TreeLesson): boolean {
  return lesson.published !== false;
}

/**
 * Noli chapters read, over the chapters the written lessons cover. A lesson
 * can cover two chapters and two lessons can share one, so chapters are
 * counted once, and count as read when no lesson on them is left.
 */
export function chaptersRead(units: TreeUnit[]): { read: number; total: number } {
  const lessons = units.flatMap((u) => u.lessons).filter(isWritten);
  const all = new Set(lessons.flatMap((l) => l.chapters ?? []));
  const left = new Set(lessons.filter((l) => l.status !== "done").flatMap((l) => l.chapters ?? []));
  return { read: all.size - left.size, total: all.size };
}

/** Every written lesson is done; stubs do not count, and an empty book is not read. */
export function allRead(units: TreeUnit[]): boolean {
  const written = units.flatMap((u) => u.lessons).filter(isWritten);
  return written.length > 0 && written.every((l) => l.status === "done");
}

/** The unit to mark as current in the nav: the one holding the active lesson, else the first. */
export function currentUnitId(units: TreeUnit[]): string | null {
  const withActive = units.find((u) => u.lessons.some((l) => l.status === "active"));
  return (withActive ?? units[0])?.id ?? null;
}
