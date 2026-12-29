"use client";

import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/**
 * "Meet" and Rizal's full name, as one heading (plan 022): the small first
 * line leads into the name, set large. A screen reader hears one title,
 * "Meet José Protacio Rizal Mercado y Alonso Realonda". It is the h1 of the
 * life page and an h2 on the front page, whose h1 is its own title.
 *
 * `on` is the ground it stands on: the navy bar color, where the small line
 * is gold, or the page's paper, where gold would be too faint to read and the
 * small line takes the paper's own accent.
 */
export function RizalName({ as: Heading, id, on, className }: { as: "h1" | "h2"; id: string; on: "bar" | "paper"; className?: string }) {
  const t = useT();
  return (
    <Heading id={id} className={cn("font-serif leading-[1.1] font-bold text-balance", className)}>
      <span className={cn("block text-sm tracking-widest uppercase", on === "bar" ? "text-gold" : "text-primary-text")}>{t.meetLead}</span>{" "}
      <span className="mt-2 block text-3xl md:text-4xl lg:text-5xl">{t.rizalFullName}</span>
    </Heading>
  );
}

/** The public domain photograph, as a small framed plate (public/rizal/SOURCE.md). */
export function RizalPlate({ className, eager = false }: { className?: string; eager?: boolean }) {
  const t = useT();
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a prerendered plate with its own 1x and 2x files
    <img
      src="/rizal/plate-240.png"
      srcSet="/rizal/plate-240.png 1x, /rizal/plate-480.png 2x"
      width={240}
      height={320}
      alt={t.plateCaption}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      className={cn("aspect-[3/4] shrink-0 rounded-sm border border-gold shadow-[4px_5px_0_var(--border)]", className)}
    />
  );
}
