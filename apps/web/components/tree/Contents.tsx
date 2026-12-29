"use client";

import { titleIn, useLang, useT } from "@/lib/i18n";
import { allRead, bookAndPart, chaptersRead, isWritten } from "@/lib/tree/summary";
import type { Tree } from "@/lib/types.generated";
import { ChapterRow } from "./ChapterRow";

/**
 * Home as the book's table of contents (plan 014 E, D42), in place of the
 * winding path: units are parts, lessons are rows with their Noli chapter
 * numbers. A lesson that is not written yet is not a row; its part says so.
 */
export function Contents({ tree }: { tree: Tree }) {
  const t = useT();
  const lang = useLang();
  const { read, total } = chaptersRead(tree.units);
  const started = tree.units.some((u) => u.lessons.some((l) => l.status === "done"));
  const book = tree.units.map((u) => bookAndPart(u.title).book).find(Boolean);

  return (
    <div className="flex flex-col gap-6 pb-8">
      <div className="pt-2 text-center">
        {book && <h2 className="font-serif text-4xl leading-tight font-bold lg:text-5xl">{book}</h2>}
        {total > 0 && (
          <p className="mt-1 font-serif text-lg text-muted-foreground italic">
            {t.chaptersRead(read, total)}
          </p>
        )}
      </div>

      {tree.units.map((unit, i) => {
        const written = unit.lessons.filter(isWritten);
        return (
          // From 1280px the top bar stays on screen (56px). The parts list scrolls the section to the top, and a
          // #unit address goes to the heading: both rest 5rem down, clear of the bar, with the line above cut clean.
          <section key={unit.id} aria-labelledby={`unit-${unit.id}`} className="xl:scroll-mt-20">
            <div className="flex items-baseline justify-between gap-4 font-serif text-lg text-muted-foreground italic">
              <h3 id={`unit-${unit.id}`} className="font-serif italic xl:scroll-mt-20">
                {t.part(unit.order_index)}: {bookAndPart(titleIn(lang, unit)).part}
              </h3>
              {i === 0 && total > 0 && (
                <span aria-hidden className="text-base">
                  {t.chapterColumn}
                </span>
              )}
            </div>
            {written.length > 0 && (
              <ol className="mt-1">
                {written.map((lesson) => (
                  <li key={lesson.id}>
                    <ChapterRow lesson={lesson} started={started} />
                  </li>
                ))}
              </ol>
            )}
            {written.length < unit.lessons.length && (
              <p className="mt-1.5 pl-6 font-serif text-lg text-muted-foreground">
                {written.length > 0 ? t.moreWritten : t.stillWritten}
              </p>
            )}
          </section>
        );
      })}

      {allRead(tree.units) && (
        <section aria-label={t.endLabel} className="rule-double-top pt-5 text-center font-serif text-lg">
          <p className="font-bold">{t.endTitle}</p>
          <p className="mt-1 text-muted-foreground">{t.endNote}</p>
        </section>
      )}
    </div>
  );
}
