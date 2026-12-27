"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { markVisited } from "@/lib/visit";

/** The places on the front page that the menu points at, in order. */
const SECTIONS = ["works", "life", "talk", "contact"] as const;
type Section = (typeof SECTIONS)[number];

/** One entry of the menu in the header bar; the colors are the bar's own. */
const LINK =
  "flex min-h-11 items-center px-3 text-sm font-bold text-foreground underline-offset-8 hover:underline aria-[current]:underline aria-[current]:decoration-gold aria-[current]:decoration-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/**
 * The menu in the header bar: Works, Life, Talk, Quiz, Contact (plan 017; the
 * names are the owner's). Works, Life, Talk and Contact are places on the
 * front page; Quiz is the contents, where each chapter ends in its questions.
 *
 * `onFrontPage` is true on the front page itself. There a click scrolls to the
 * place (smoothly, unless the reader asked for reduced motion) and the entry
 * for the part of the page being read is underlined. Anywhere else the same
 * entries are ordinary links to the front page.
 *
 * Hidden below 1024px, where the bar has no room for five entries.
 */
export function SiteNav({ onFrontPage = false }: { onFrontPage?: boolean }) {
  const t = useT();
  const [current, setCurrent] = useState<Section | null>(null);

  // Which part of the page crosses the middle of the window: that entry is the current one.
  useEffect(() => {
    if (!onFrontPage || typeof IntersectionObserver !== "function") return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setCurrent(e.target.id as Section);
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    for (const id of SECTIONS) {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [onFrontPage]);

  function scrollTo(e: React.MouseEvent, id: Section) {
    const el = document.getElementById(id);
    if (!el || typeof el.scrollIntoView !== "function") return; // let the link jump as links do
    e.preventDefault();
    const reduce = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    window.history.replaceState(null, "", `#${id}`);
  }

  const labels: Record<Section, string> = { works: t.navWorks, life: t.navLife, talk: t.navTalk, contact: t.navContact };
  const place = (id: Section) =>
    onFrontPage ? (
      <a key={id} href={`#${id}`} onClick={(e) => scrollTo(e, id)} aria-current={current === id ? "location" : undefined} className={LINK}>
        {labels[id]}
      </a>
    ) : (
      <Link key={id} href={`/about#${id}`} className={LINK}>
        {labels[id]}
      </Link>
    );

  return (
    <nav aria-label={t.navLabel} className={cn("hidden items-center lg:flex")}>
      {place("works")}
      {place("life")}
      {place("talk")}
      <Link href="/" onClick={markVisited} className={LINK}>
        {t.navQuiz}
      </Link>
      {place("contact")}
    </nav>
  );
}
