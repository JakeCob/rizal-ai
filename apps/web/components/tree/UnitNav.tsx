"use client";

import { UnitBadge } from "@/components/motif/UnitBadge";
import { Progress } from "@/components/ui/progress";
import { titleIn, useLang, useT } from "@/lib/i18n";
import { bookAndPart, chaptersRead, currentUnitId } from "@/lib/tree/summary";
import { cn } from "@/lib/utils";
import type { TreeUnit } from "@/lib/types.generated";

/**
 * The parts list beside the contents from 768px up (plan 010, plan 014 E). Each link points
 * at the unit's heading; a click scrolls the unit's section to the top
 * instead, so the page lands on the part's top. Smooth only when the user has not asked for less motion.
 * The unit holding the active lesson (else the first) carries
 * aria-current="true" and a tinted state. The list's negative margin cancels
 * the links' padding, so the text lines up with the wordmark above.
 */
export function UnitNav({ units }: { units: TreeUnit[] }) {
  const t = useT();
  const lang = useLang();
  const current = currentUnitId(units);
  return (
    <nav aria-label={t.parts} className="flex flex-col gap-2">
      <p className="rule-double pb-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">{t.parts}</p>
      <ul className="-mx-2 flex flex-col gap-1">
        {units.map((unit) => {
          const { read, total } = chaptersRead([unit]);
          const { part } = bookAndPart(titleIn(lang, unit));
          const isCurrent = unit.id === current;
          return (
            <li key={unit.id}>
              <a
                href={`#unit-${unit.id}`}
                aria-current={isCurrent ? "true" : undefined}
                onClick={(event) => {
                  const section = document.getElementById(`unit-${unit.id}`)?.closest("section");
                  if (!section) return;
                  event.preventDefault();
                  section.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
                }}
                className={cn(
                  "flex flex-col gap-1.5 rounded-[2px] px-2 py-2 hover:bg-muted focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/50",
                  isCurrent && "bg-primary-tint hover:bg-primary-tint",
                )}
              >
                <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{t.part(unit.order_index)}</span>
                <span className={cn("flex items-start gap-2", isCurrent && "text-primary-text")}>
                  <UnitBadge unit={unit.order_index} className="mt-0.5 size-6 shrink-0" />
                  <span className="font-serif text-lg italic leading-tight">{part}</span>
                </span>
                {total > 0 && (
                  <Progress
                    value={(read / total) * 100}
                    aria-label={t.partProgress(part)}
                    className="[&_[data-slot=progress-track]]:h-1.5 [&_[data-slot=progress-track]]:bg-border"
                  />
                )}
                <span className="text-xs text-muted-foreground">
                  {total > 0 ? t.chaptersRead(read, total) : t.stillWritten}
                </span>
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
