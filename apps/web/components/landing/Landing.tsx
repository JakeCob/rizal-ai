"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Volume2 } from "lucide-react";
import { BrandHeader } from "@/components/BrandHeader";
import { SiteNav } from "@/components/SiteNav";
import { Reveal } from "@/components/motion/Reveal";
import { FeedbackLink } from "@/components/FeedbackLink";
import { Divider } from "@/components/motif/Divider";
import { printButton } from "@/components/ui/print-button";
import { getApiClient } from "@/lib/api";
import { play, stop } from "@/lib/audio/player";
import { useLang, useT } from "@/lib/i18n";
import type { Messages } from "@/lib/i18n/en";
import { nextLesson } from "@/lib/tree/summary";
import type { Beat } from "@/lib/types.generated";
import { cn } from "@/lib/utils";
import { markVisited } from "@/lib/visit";

/** How many of lesson 1's lines the Noli shows. */
const PREVIEW_LINES = 3;

/**
 * The landing page (plan 017): the front door for a first-time visitor, laid
 * out like the title page of the book the rest of the app is. One job: say
 * what RizalAI is and get the visitor into the first lesson in one tap.
 *
 * Frontend notes for a reader who knows Python better:
 * - The words, the covers and Rizal's life are plain HTML the server sends, so
 *   the page reads before any request finishes. Only two things wait for the
 *   API: where the start link points, and the three lines of lesson 1.
 * - Both requests use the same cache keys as the contents page (["tree"]) and
 *   the lesson page (["lesson", id]). The data is therefore already there when
 *   the visitor taps start, and the lesson opens without a spinner.
 * - If the API is slow or down, the start link points at home and the lines
 *   are left out. Nothing on the page is an error state.
 *
 * `home` is true at the home address, where the page must stay hidden from a
 * returning learner until the contents replace it (see data-landing in
 * app/globals.css), and false at /about, where it always shows.
 */
export function Landing({ home = false }: { home?: boolean }) {
  const t = useT();
  const api = getApiClient();
  const tree = useQuery({ queryKey: ["tree"], queryFn: () => api.getTree() });
  const next = tree.data ? nextLesson(tree.data) : null;
  const started =
    tree.data?.units.some((u) => u.lessons.some((l) => l.status === "done")) ??
    false;
  // The preview is always lesson 1, whichever lesson the learner is on.
  const firstId = tree.data?.units[0]?.lessons[0]?.id;
  const first = useQuery({
    queryKey: ["lesson", firstId],
    queryFn: () => api.getLesson(firstId!),
    enabled: Boolean(firstId),
  });
  // The lesson the start link opens: fetched ahead, so the tap shows it at once.
  const nextId = next?.lesson.id;
  useQuery({
    queryKey: ["lesson", nextId],
    queryFn: () => api.getLesson(nextId!),
    enabled: Boolean(nextId),
  });

  // A clip still talking would follow the visitor into the lesson.
  useEffect(() => stop, []);

  const start = (
    <Link
      href={nextId ? `/lesson/${nextId}` : "/"}
      onClick={markVisited}
      className={printButton({ className: "w-full sm:w-80" })}
    >
      {started ? t.continueReading : t.startReading}
    </Link>
  );

  return (
    // data-layout="wide" asks the layout frame for the wider width, as the contents page does: a wider card
    // from 768px and the whole window from 1280px, where the header becomes a band from edge to edge.
    <div
      id="top"
      data-landing={home ? "home" : "about"}
      data-layout="wide"
      className="flex flex-1 flex-col px-4 md:px-10"
    >
      {/* From 1280px the bar also crosses the body's 1.5rem gutters (4rem a side in all), and its padding is that plus the gap beside the 72rem column, so the logo and the buttons line up with the column. */}
      <BrandHeader
        className="-mx-4 px-4 md:-mx-10 md:rounded-t-3xl md:px-10 xl:-mx-16 xl:rounded-none xl:sticky xl:top-0 xl:z-30 xl:px-[max(4rem,calc((100%-72rem)/2+4rem))]"
        home="#top"
      >
        {/* From 1280px the bar stays at the top of the window while the page scrolls, so the menu is always at hand. */}
        <SiteNav onFrontPage />
      </BrandHeader>
      {/* overflow-x-clip: a block waiting to slide in from the side must not add a sideways scroll. */}
      <main className="flex flex-1 flex-col items-center overflow-x-clip pb-6 lg:mx-auto lg:w-full lg:max-w-6xl lg:pb-10">
        {/* The title page: everything a visitor needs to start, above the fold at 375 x 667. */}
        <section className="flex w-full flex-col items-center pt-8 text-center md:pt-12">
          <h2 className="landing-rise max-w-[20ch] font-serif text-3xl font-bold leading-tight text-balance md:text-4xl lg:text-5xl">
            {t.landingTitle}
          </h2>
          <span
            aria-hidden="true"
            className="landing-rise mt-4 block h-px w-16 bg-gold [--rise-delay:80ms]"
          />
          <p className="landing-rise mt-4 max-w-[34ch] text-base text-balance text-muted-foreground [--rise-delay:160ms] lg:text-lg">
            {t.landingLead}
          </p>
          <div className="landing-rise mt-6 flex w-full flex-col items-center [--rise-delay:240ms]">
            {start}
          </div>
          <Link
            href="/"
            onClick={markVisited}
            className="mt-1 flex min-h-11 items-center px-3 text-sm text-foreground underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {t.seeAllChapters}
          </Link>
        </section>

        <Divider className="mt-6 w-full" />

        {/* One column on a phone and a tablet; from 1024px the two novels sit side by side. */}
        <section
          id="works"
          aria-labelledby="landing-novels"
          className="scroll-mt-20 mt-6 flex w-full flex-col gap-10 lg:grid lg:grid-cols-2 lg:gap-x-16"
        >
          <h2
            id="landing-novels"
            className="text-center font-script text-4xl leading-none lg:col-span-full lg:text-5xl"
          >
            {t.theNovels}
          </h2>

          <Book
            title={t.noliTitle}
            printed={t.noliPrinted}
            about={t.noliAbout}
            from="left"
            image="noli-cover"
            ratio="aspect-[280/447]"
            alt={t.noliCoverAlt}
            caption={t.noliCoverCaption}
          >
            {first.data && (
              <div className="mt-5">
                <h4 className="text-xs font-bold tracking-widest text-muted-foreground uppercase">
                  {t.firstLines}
                </h4>
                <Lines
                  beats={first.data.vignette.slice(0, PREVIEW_LINES)}
                  t={t}
                />
              </div>
            )}
            <p className="mt-4 text-sm text-muted-foreground">{t.retoldNote}</p>
          </Book>

          <Book
            title={t.filiTitle}
            printed={t.filiPrinted}
            about={t.filiAbout}
            from="right"
            image="fili-cover"
            ratio="aspect-[2/3]"
            alt={t.filiCoverAlt}
            caption={t.filiCoverCaption}
            badge={t.comingLater}
          />
        </section>

        <Divider className="mt-10 w-full" />

        <Reveal className="mt-6 w-full lg:max-w-3xl">
          <section
            id="life"
            aria-labelledby="landing-life"
            className="w-full scroll-mt-20"
          >
            <div className="flex items-start justify-between gap-4">
              <h2
                id="landing-life"
                className="rule-double pb-1 font-script text-3xl leading-tight min-[420px]:text-4xl"
              >
                {t.lifeTitle}
              </h2>
              {/* eslint-disable-next-line @next/next/no-img-element -- a prerendered plate with its own 1x and 2x files */}
              <img
                src="/rizal/plate-240.png"
                srcSet="/rizal/plate-240.png 1x, /rizal/plate-480.png 2x"
                width={72}
                height={96}
                alt={t.plateCaption}
                loading="lazy"
                decoding="async"
                className="aspect-[3/4] w-18 shrink-0 rounded-sm border border-border"
              />
            </div>
            <dl className="mt-4 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-3">
              {(
                [
                  ["1861", t.life1861],
                  ["1887", t.life1887],
                  ["1891", t.life1891],
                  ["1892", t.life1892],
                  ["1896", t.life1896],
                ] as const
              ).map(([year, told]) => (
                <div key={year} className="contents">
                  <dt className="font-serif text-lg font-bold tabular-nums text-primary-text">
                    {year}
                  </dt>
                  <dd className="font-serif text-lg leading-snug">{told}</dd>
                </div>
              ))}
            </dl>
          </section>
        </Reveal>

        <div className="mt-10 flex w-full flex-col items-center">{start}</div>

        <Divider className="mt-10 w-full" />

        {/* Not built yet (plan 018 holds the draft): named here so a visitor knows it is coming, and told plainly that it will be an AI character. */}
        <Reveal className="mt-6 w-full">
          <section
            id="talk"
            aria-labelledby="landing-talk"
            className="flex w-full scroll-mt-20 flex-col items-center text-center"
          >
            <h2
              id="landing-talk"
              className="font-script text-4xl leading-none lg:text-5xl"
            >
              {t.talkTitle}
            </h2>
            <p className="mt-3 inline-block rounded-[2px] border border-foreground px-2 py-0.5 text-xs font-bold">
              {t.comingLater}
            </p>
            <p className="mt-3 max-w-[46ch] text-sm leading-relaxed text-balance">
              {t.talkAbout}
            </p>
          </section>
        </Reveal>

        <section
          id="contact"
          aria-labelledby="landing-contact"
          className="mt-10 flex w-full scroll-mt-20 flex-col items-center text-center"
        >
          <h2
            id="landing-contact"
            className="text-xs font-bold tracking-widest text-muted-foreground uppercase"
          >
            {t.contactTitle}
          </h2>
          <p className="mt-2 text-sm">{t.contactAbout}</p>
          <FeedbackLink />
        </section>
        <p className="px-6 pt-4 text-center text-xs text-balance text-muted-foreground">
          {t.aiVoicesNote}
        </p>
      </main>
    </div>
  );
}

/** One novel: its image drawn as a book lying on the page, then what it is. */
function Book({
  title,
  printed,
  about,
  image,
  ratio,
  alt,
  caption,
  badge,
  from,
  children,
}: {
  title: string;
  printed: string;
  about: string;
  image: "noli-cover" | "fili-cover";
  ratio: string;
  alt: string;
  caption: string;
  badge?: string;
  /** The side the book slides in from. */
  from: "left" | "right";
  children?: React.ReactNode;
}) {
  const id = `landing-${image}`;
  return (
    <Reveal from={from}>
      <article aria-labelledby={id} className="group">
        <div className="flex items-start gap-4 lg:gap-6">
          <figure className="w-[140px] shrink-0 lg:w-[200px]">
            {/* The image is untouched; the book around it is drawn: a line for the spine's hinge and a printed shadow under the board. */}
            <div className="relative rounded-r-[3px] rounded-l-[1px] shadow-[3px_4px_0_var(--border)] transition-[transform,box-shadow] duration-300 ease-out motion-safe:group-hover:-translate-y-1 motion-safe:group-hover:-rotate-1 motion-safe:group-hover:shadow-[6px_9px_0_var(--border)]">
              {/* eslint-disable-next-line @next/next/no-img-element -- prerendered 1x and 2x files; next/image would add a request-time optimizer for nothing */}
              <img
                src={`/books/${image}-280.jpg`}
                srcSet={`/books/${image}-280.jpg 1x, /books/${image}-560.jpg 2x`}
                width={140}
                alt={alt}
                decoding="async"
                className={cn(
                  "w-full rounded-r-[3px] rounded-l-[1px] border border-foreground/40",
                  ratio,
                )}
              />
              <span
                aria-hidden="true"
                className="absolute inset-y-0 left-1.5 w-px bg-foreground/30"
              />
            </div>
            <figcaption className="mt-2 text-xs leading-tight text-muted-foreground">
              {caption}
            </figcaption>
          </figure>
          <div className="min-w-0">
            <h3
              id={id}
              lang="es"
              className="font-serif text-2xl font-bold leading-tight"
            >
              {title}
            </h3>
            <p className="mt-1 text-xs font-bold tracking-widest text-muted-foreground uppercase">
              {printed}
            </p>
            {badge && (
              <p className="mt-2 inline-block rounded-[2px] border border-foreground px-2 py-0.5 text-xs font-bold">
                {badge}
              </p>
            )}
            <p className="mt-2 text-sm leading-relaxed">{about}</p>
          </div>
        </div>
        {children}
      </article>
    </Reveal>
  );
}

/** Lesson 1's first lines, each with its clip, as the lesson itself shows them. */
function Lines({ beats, t }: { beats: readonly Beat[]; t: Messages }) {
  const lang = useLang();
  return (
    <ol className="mt-3 flex flex-col gap-4">
      {beats.map((beat, i) => (
        <li key={beat.line_id} className="flex flex-col gap-1">
          {beat.speaker && (
            <p className="font-serif text-lg italic leading-tight text-muted-foreground">
              {beat.speaker}
            </p>
          )}
          <div className="flex items-start gap-3">
            <button
              type="button"
              aria-label={t.playLine(i + 1)}
              disabled={!beat.audio_url}
              onClick={() => beat.audio_url && play(beat.audio_url)}
              className={cn(
                "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-tint text-primary-text disabled:opacity-50",
                // The box stays 36px; ::before reaches 4px past each edge, which makes the 44px target SPEC.md asks for.
                "relative before:absolute before:-inset-1 before:content-['']",
                "active:brightness-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
              )}
            >
              <Volume2 aria-hidden className="h-5 w-5" />
            </button>
            <div>
              <p
                lang="tl"
                className="font-serif text-lg font-bold leading-snug"
              >
                {beat.tl}
              </p>
              {/* Someone reading in Tagalog asked for no English, as in a lesson (SPEC.md 6.1.1). */}
              {lang === "en" && (
                <p lang="en" className="text-sm text-muted-foreground">
                  {beat.en}
                </p>
              )}
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}
