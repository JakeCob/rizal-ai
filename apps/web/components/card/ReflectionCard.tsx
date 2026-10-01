"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import type { LayerOut, QuotedSpan, ReflectionOut } from "@/lib/types.generated";

/**
 * The plate's caption and alt text. The source (public/rizal/SOURCE.md)
 * records the photograph as 1890s with no place, so the caption says no more.
 */
export const PLATE_CAPTION = "Jose Rizal, 1890s";

/**
 * The "In Rizal's voice" card (DECISIONS.md D01, D02, D03). Three labeled
 * passage layers show the originals verbatim. The generated reflection sits
 * in its own block, clearly marked as generated, and only the quoted spans
 * inside it carry Rizal's byline, each linked to the passage it came from.
 */
export function ReflectionCard({ data }: { data: ReflectionOut }) {
  return (
    <div className="flex flex-col gap-4 md:grid md:grid-cols-2 md:items-start md:gap-5">
      <section aria-label="The passage" className="rounded-2xl border-2 border-border bg-card p-4">
        <h2 className="rule-double pb-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">The passage</h2>
        <div className="mt-2 flex flex-col gap-2">
          {data.layers.map((layer) => (
            <Layer key={layer.language} layer={layer} />
          ))}
        </div>
      </section>

      {data.status === "published" && data.reflection ? (
        <Reflection tl={data.reflection.tl} en={data.reflection.en} spans={data.reflection.quoted_spans} />
      ) : (
        <p className="px-1 text-sm text-muted-foreground">Rizal&apos;s reflection is not available for this lesson yet.</p>
      )}
    </div>
  );
}

function Layer({ layer }: { layer: LayerOut }) {
  return (
    <Collapsible>
      <CollapsibleTrigger
        render={
          <button
            type="button"
            className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm font-bold hover:bg-muted"
          />
        }
      >
        <span>{layer.label}</span>
        <ChevronDown aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground" />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="flex flex-col gap-3 px-3 pb-3 pt-1">
          {layer.passages.map((p) => (
            <p
              key={p.id}
              lang={layer.language}
              className="font-serif text-[15px] leading-relaxed lg:text-base"
              data-passage-id={p.id}
            >
              {p.text}
            </p>
          ))}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

function Reflection({ tl, en, spans }: { tl: string; en: string; spans: QuotedSpan[] }) {
  const [lang, setLang] = useState<"tl" | "en">("tl");
  const text = lang === "tl" ? tl : en;
  return (
    <section aria-label="In Rizal's voice" className="rounded-2xl border-2 border-primary/30 bg-primary-tint p-4 dark:border-border">
      {/* The header is stacked (plan 013): the title and its caption beside the
          portrait plate, then the language tabs on their own row, so the title
          never wraps beside the tabs. */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="rule-double pb-1 font-script text-2xl leading-tight">In Rizal&apos;s voice</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Generated from the cited passages. Only the highlighted words are Rizal&apos;s own.
          </p>
        </div>
        <figure className="w-18 shrink-0 lg:w-24">
          {/* eslint-disable-next-line @next/next/no-img-element -- a prerendered plate with its own 1x and 2x files */}
          <img
            src="/rizal/plate-240.png"
            srcSet="/rizal/plate-240.png 1x, /rizal/plate-480.png 2x"
            width={72}
            height={96}
            alt={PLATE_CAPTION}
            decoding="async"
            className="aspect-[3/4] w-full rounded-sm border border-border"
          />
          <figcaption aria-hidden="true" className="mt-1 text-center text-xs leading-tight text-muted-foreground">
            {PLATE_CAPTION}
          </figcaption>
        </figure>
      </div>
      <div className="mt-3">
        <div role="tablist" aria-label="Reflection language" className="inline-flex rounded-xl bg-muted p-1">
          {(["tl", "en"] as const).map((code) => (
            <button
              key={code}
              type="button"
              role="tab"
              aria-selected={lang === code}
              onClick={() => setLang(code)}
              className={cn(
                "h-9 rounded-lg px-3 text-xs font-bold uppercase tracking-wide",
                lang === code ? "bg-card shadow-sm" : "text-muted-foreground",
              )}
            >
              {code === "tl" ? "Tagalog" : "English"}
            </button>
          ))}
        </div>
      </div>
      <p lang={lang} className="mt-3 font-serif text-[17px] leading-relaxed lg:text-lg">
        {highlight(text, spans)}
      </p>
    </section>
  );
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Wrap every occurrence of a quoted span in a mark carrying its passage id. */
function highlight(text: string, spans: QuotedSpan[]): React.ReactNode[] {
  if (spans.length === 0) return [text];
  const pattern = new RegExp(`(${spans.map((s) => escapeRegExp(s.text)).join("|")})`, "g");
  const byText = new Map(spans.map((s) => [s.text, s.passage_id]));
  return text.split(pattern).map((part, i) => {
    const passageId = byText.get(part);
    return passageId ? (
      <mark
        key={i}
        role="mark"
        data-passage-id={passageId}
        className="rounded bg-highlight px-0.5 font-serif italic text-highlight-foreground"
      >
        {part}
      </mark>
    ) : (
      <span key={i}>{part}</span>
    );
  });
}
