"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Volume2 } from "lucide-react";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { play, stop } from "@/lib/audio/player";
import { useLang, useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { Beat, VocabItem } from "@/lib/types.generated";

/**
 * Line-by-line reveal. Revealed lines stay on screen; earlier ones dim and
 * the current one is bright (docs/ui-references.md section 4). Tagalog
 * words that are in the lesson's target vocabulary are tappable and open a
 * gloss sheet; the gloss comes from the lesson, never from the network.
 * An earlier beat dims its speaker, play button and Tagalog line to --dim,
 * and its English gloss (already muted) only to --dim-gloss, so the gloss
 * keeps 3:1 (plan 013 G). The current line is scrolled into view on reveal
 * and on remount (the player unmounts during every exercise), clearing the
 * fixed footer; the story's final beat keeps a larger margin so the garland
 * the runner draws under it clears the footer too. With the interface in
 * Tagalog the English gloss under each line is left out (plan 014 F).
 * A line's clip plays on the app's one audio element (lib/audio/player.ts)
 * and stops when the story is left (plan 015).
 */
export function VignettePlayer({
  beats,
  revealed,
  vocab = [],
}: {
  beats: readonly Beat[];
  revealed: number;
  vocab?: readonly VocabItem[];
}) {
  const t = useT();
  const lang = useLang();
  const [selected, setSelected] = useState<VocabItem | null>(null);
  const glossary = useMemo(() => new Map(vocab.map((v) => [normalize(v.tl), v])), [vocab]);
  const currentRef = useRef<HTMLLIElement>(null);

  useEffect(() => {
    const el = currentRef.current;
    if (!el || typeof el.scrollIntoView !== "function") return;
    const reduce =
      typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // nearest: an already visible line does not jump; scroll-mb-28 keeps it clear of the footer.
    el.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
  }, [revealed]);

  // Stop the clip when the story is left. A listening exercise usually comes
  // right after the line it is cut from, and a line still talking would read
  // out its answer.
  useEffect(() => stop, []);

  return (
    <>
      <ol className="flex flex-col gap-5 md:gap-7" aria-label={t.story}>
        {beats.slice(0, revealed + 1).map((beat, i) => {
          const dimmed = i < revealed;
          const final = i === beats.length - 1;
          const dim = cn("transition-opacity duration-200", dimmed ? "opacity-(--dim)" : "opacity-100");
          return (
            <li
              key={beat.line_id}
              ref={dimmed ? undefined : currentRef}
              data-dimmed={dimmed ? "true" : "false"}
              aria-current={dimmed ? undefined : "step"}
              // The final beat's margin also covers the garland below it: its 16px gap and 28px (34 from lg) row, plus 8px.
              className={cn("flex flex-col gap-1", final ? "scroll-mb-44 md:scroll-mb-52" : "scroll-mb-28 md:scroll-mb-36")}
            >
              {beat.speaker && (
                <p className={cn("font-serif text-xl italic leading-tight text-muted-foreground lg:text-2xl", dim)}>{beat.speaker}</p>
              )}
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  aria-label={t.playLine(i + 1)}
                  disabled={!beat.audio_url}
                  onClick={() => beat.audio_url && play(beat.audio_url)}
                  className={cn(
                    "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-tint text-primary-text disabled:opacity-50 md:h-11 md:w-11",
                    // The box stays 36px, so the layout does not move. ::before is an invisible box inside the button that
                    // reaches 4px past each edge, and a tap on it is a tap on the button: the 44px target SPEC.md asks for.
                    "relative before:absolute before:-inset-1 before:content-['']",
                    "active:brightness-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                    // A disabled button on an earlier beat stays fainter than the current beat's (0.5 of the dim).
                    dimmed && "opacity-(--dim) disabled:opacity-[calc(var(--dim)*0.5)]",
                  )}
                >
                  <Volume2 aria-hidden className="h-5 w-5" />
                </button>
                <div>
                  <p lang="tl" className={cn("font-serif text-lg font-bold leading-snug lg:text-2xl lg:leading-relaxed", i === 0 && "drop-cap", dim)}>
                    <Words text={beat.tl} glossary={glossary} onPick={setSelected} />
                  </p>
                  {/* Someone reading in Tagalog asked for no English; the word glosses stay (SPEC.md 6.1.1). */}
                  {lang === "en" && (
                    <p
                      lang="en"
                      className={cn(
                        "text-sm text-muted-foreground transition-opacity duration-200 lg:text-base lg:leading-relaxed",
                        dimmed ? "opacity-(--dim-gloss)" : "opacity-100",
                      )}
                    >
                      {beat.en}
                    </p>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ol>

      <Sheet open={selected !== null} onOpenChange={(open) => !open && setSelected(null)}>
        <SheetContent side="bottom" className="rounded-t-3xl px-5 pb-8 pt-5" aria-label={t.wordGloss}>
          {selected && (
            <div className="flex flex-col gap-1">
              <p lang="tl" className="text-2xl font-extrabold">
                {selected.tl}
              </p>
              <p lang="en" className="text-lg">
                {selected.en}
              </p>
              {selected.pos && <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{t.partOfSpeech(selected.pos)}</p>}
              {selected.note && <p className="text-sm text-muted-foreground">{selected.note}</p>}
            </div>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}

function normalize(word: string): string {
  return word.toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
}

function Words({
  text,
  glossary,
  onPick,
}: {
  text: string;
  glossary: Map<string, VocabItem>;
  onPick: (item: VocabItem) => void;
}) {
  const parts = text.split(/(\s+)/);
  return (
    <>
      {parts.map((part, i) => {
        if (/^\s+$/.test(part) || part === "") return part;
        const item = glossary.get(normalize(part));
        if (!item) return <span key={i}>{part}</span>;
        return (
          <button
            key={i}
            type="button"
            onClick={() => onPick(item)}
            className="rounded-md underline decoration-primary-text/50 decoration-2 underline-offset-4 hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {part}
          </button>
        );
      })}
    </>
  );
}
