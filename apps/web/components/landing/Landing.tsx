"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Volume2 } from "lucide-react";
import { BrandHeader } from "@/components/BrandHeader";
import { SiteNav } from "@/components/SiteNav";
import { Reveal } from "@/components/motion/Reveal";
import { FeedbackLink } from "@/components/FeedbackLink";
import { printButton } from "@/components/ui/print-button";
import { getApiClient } from "@/lib/api";
import { play, stop } from "@/lib/audio/player";
import { useLang, useT } from "@/lib/i18n";
import { nextLesson } from "@/lib/tree/summary";
import { cn } from "@/lib/utils";

/**
 * The front page (plan 017), at the home address for everyone. It says what
 * RizalAI is and gets a visitor into the first chapter in one tap.
 *
 * Frontend notes for a reader who knows Python better:
 * - The page is a stack of bands, each as wide as the window with its own
 *   background, and each holding one centered column (the Band component).
 *   The colors are the app's tokens, so the dark theme follows without a
 *   second set of rules.
 * - The words, the covers and Rizal's life are plain HTML the server sends, so
 *   the page reads before any request finishes. Only two things wait for the
 *   API: where the start link points, and the first line of lesson 1.
 * - Both requests use the same cache keys as the contents page (["tree"]) and
 *   the lesson page (["lesson", id]). The data is therefore already there when
 *   the visitor taps start, and the lesson opens without a spinner.
 * - If the API is slow or down, the start link points at the contents and the
 *   line is left out. Nothing on the page is an error state.
 * - Motion (the title rising in, the bands sliding in on scroll) is described
 *   in components/motion/Reveal.tsx and at the end of app/globals.css.
 */
export function Landing() {
  const t = useT();
  const lang = useLang();
  const api = getApiClient();
  const tree = useQuery({ queryKey: ["tree"], queryFn: () => api.getTree() });
  const next = tree.data ? nextLesson(tree.data) : null;
  const started = tree.data?.units.some((u) => u.lessons.some((l) => l.status === "done")) ?? false;
  // The line the Noli's cover plays is always lesson 1's first, whichever lesson the learner is on.
  const firstId = tree.data?.units[0]?.lessons[0]?.id;
  const first = useQuery({ queryKey: ["lesson", firstId], queryFn: () => api.getLesson(firstId!), enabled: Boolean(firstId) });
  const line = first.data?.vignette[0];
  // The lesson the start link opens: fetched ahead, so the tap shows it at once.
  const nextId = next?.lesson.id;
  useQuery({ queryKey: ["lesson", nextId], queryFn: () => api.getLesson(nextId!), enabled: Boolean(nextId) });

  // A clip still talking would follow the visitor into the lesson.
  useEffect(() => stop, []);

  const start = (
    <Link href={nextId ? `/lesson/${nextId}` : "/chapters"} className={printButton({ className: "w-full sm:w-80" })}>
      {started ? t.continueReading : t.startReading}
    </Link>
  );

  return (
    // data-layout="wide" asks the layout frame for the wider width, as the contents page does: a wider card from
    // 768px and the whole window from 1280px. There the body still has 1.5rem gutters; xl:-mx-6 crosses them, so
    // the header and every band run from edge to edge.
    <div id="top" data-landing data-layout="wide" className="flex flex-1 flex-col xl:-mx-6">
      {/* The wordmark is a paragraph here: this page's h1 is its title. From 1280px the bar stays at the top of the
          window while the page scrolls, and its padding is the gap beside the 72rem column, so the logo and the
          buttons line up with every band's column. */}
      <BrandHeader
        wordmark="p"
        home="#top"
        className="px-4 md:rounded-t-3xl md:px-10 xl:sticky xl:top-0 xl:z-30 xl:rounded-none xl:px-[max(2.5rem,calc((100%-72rem)/2))]"
      >
        <SiteNav onFrontPage />
      </BrandHeader>
      {/* overflow-x-clip: a block waiting to slide in from the side must not add a sideways scroll. */}
      <main className="flex flex-1 flex-col overflow-x-clip">
        {/* The title band, in the header's navy, with Rizal's photograph behind the words. Everything a visitor
            needs to start is here, above the fold at 375 x 667. The start button takes the bar's gold. */}
        <Band className="brand-bar relative isolate overflow-hidden py-10 [--primary-foreground:var(--bar)] [--primary:var(--bar-gold)] md:py-14 lg:py-20">
          {/* Decoration: the public domain photograph (public/rizal/SOURCE.md) in grey, laid into the navy and
              faded out toward the words. Empty alt, so a screen reader passes over it. */}
          {/* eslint-disable-next-line @next/next/no-img-element -- one prerendered file; next/image would add a request-time optimizer for nothing */}
          <img
            src="/rizal/hero-600.jpg"
            width={600}
            height={853}
            alt=""
            aria-hidden="true"
            decoding="async"
            className="pointer-events-none absolute top-0 right-0 -z-10 h-[125%] w-auto max-w-none opacity-25 mix-blend-luminosity [mask-image:linear-gradient(to_left,black_45%,transparent)] lg:[mask-image:linear-gradient(to_left,transparent,black_18%,black_50%,transparent)] lg:right-[max(0px,calc((100%-72rem)/2))] lg:opacity-45"
          />
          <div className="flex flex-col items-center text-center lg:max-w-2xl lg:items-start lg:text-left">
            <h1 className="landing-rise font-serif text-4xl font-bold leading-[1.1] text-balance md:text-5xl lg:text-6xl">{t.landingTitle}</h1>
            <span aria-hidden="true" className="landing-rise mt-5 block h-0.5 w-20 bg-gold [--rise-delay:80ms]" />
            <p className="landing-rise mt-5 max-w-[40ch] text-base text-balance text-muted-foreground [--rise-delay:160ms] lg:text-xl">{t.landingLead}</p>
            <div className="landing-rise mt-7 flex w-full flex-col items-center gap-1 [--rise-delay:240ms] sm:flex-row sm:justify-center sm:gap-4 lg:justify-start">
              {start}
              <Link
                href="/chapters"
                className="flex min-h-11 items-center px-3 text-sm text-foreground underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                {t.seeAllChapters}
              </Link>
            </div>
          </div>
        </Band>

        {/* The works, on the page's own paper. One column on a phone and a tablet; from 1024px the two novels sit side by side. */}
        <Band id="works" labelledBy="landing-novels" className="bg-background">
          <h2 id="landing-novels" className="text-center font-script text-5xl leading-none lg:text-6xl">
            {t.theNovels}
          </h2>
          <div className="mt-10 flex flex-col gap-12 lg:grid lg:grid-cols-2 lg:gap-x-16">
            <Book
              title={t.noliTitle}
              printed={t.noliPrinted}
              about={t.noliAbout}
              from="left"
              image="noli-cover"
              ratio="aspect-[280/447]"
              alt={t.noliCoverAlt}
              caption={t.noliCoverCaption}
              listen={{ label: t.listenFirstLine, onPlay: line?.audio_url ? () => play(line.audio_url!) : undefined }}
            >
              {line && (
                <blockquote className="mt-4 border-l-2 border-gold pl-3">
                  <p lang="tl" className="font-serif text-lg font-bold leading-snug">
                    {line.tl}
                  </p>
                  {/* Someone reading in Tagalog asked for no English, as in a lesson (SPEC.md 6.1.1). */}
                  {lang === "en" && (
                    <p lang="en" className="text-sm text-muted-foreground">
                      {line.en}
                    </p>
                  )}
                </blockquote>
              )}
              <p className="mt-3 text-sm text-muted-foreground">{t.retoldNote}</p>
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
          </div>
        </Band>

        {/* His life, on the darker card paper with the calado pattern. */}
        <Band id="life" labelledBy="landing-life" className="border-y border-border bg-card bg-calado">
          <Reveal className="mx-auto w-full max-w-3xl">
            <div className="flex items-start justify-between gap-4">
              <h2 id="landing-life" className="rule-double pb-1 font-script text-4xl leading-tight lg:text-5xl">
                {t.lifeTitle}
              </h2>
              {/* eslint-disable-next-line @next/next/no-img-element -- a prerendered plate with its own 1x and 2x files */}
              <img
                src="/rizal/plate-240.png"
                srcSet="/rizal/plate-240.png 1x, /rizal/plate-480.png 2x"
                width={96}
                height={128}
                alt={t.plateCaption}
                loading="lazy"
                decoding="async"
                className="aspect-[3/4] w-18 shrink-0 rounded-sm border border-border lg:w-24"
              />
            </div>
            <dl className="mt-6 grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 gap-y-4">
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
                  <dt className="font-serif text-xl font-bold tabular-nums text-primary-text">{year}</dt>
                  <dd className="font-serif text-lg leading-snug">{told}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-10 flex w-full flex-col items-center">{start}</div>
          </Reveal>
        </Band>

        {/* Talking to Rizal, in navy again. Not built yet (plan 018 holds the draft): named here so a visitor knows
            it is coming, and told plainly that it will be an AI character. */}
        <Band id="talk" labelledBy="landing-talk" className="brand-bar">
          <Reveal className="flex flex-col items-center text-center">
            <h2 id="landing-talk" className="font-script text-5xl leading-none text-gold lg:text-6xl">
              {t.talkTitle}
            </h2>
            <p className="mt-4 inline-block rounded-[2px] border border-foreground px-2 py-0.5 text-xs font-bold">{t.comingLater}</p>
            <p className="mt-4 max-w-[46ch] text-base leading-relaxed text-balance">{t.talkAbout}</p>
          </Reveal>
        </Band>

        {/* Contact and the small print, on the desk color, closing the card's rounded foot from 768px. */}
        <Band id="contact" labelledBy="landing-contact" className="bg-desk py-10 md:rounded-b-3xl lg:py-12 xl:rounded-none">
          <div className="flex flex-col items-center text-center">
            <h2 id="landing-contact" className="text-xs font-bold tracking-widest text-muted-foreground uppercase">
              {t.contactTitle}
            </h2>
            <p className="mt-2 text-sm">{t.contactAbout}</p>
            <FeedbackLink />
            <p className="pt-4 text-xs text-balance text-muted-foreground">{t.aiVoicesNote}</p>
          </div>
        </Band>
      </main>
    </div>
  );
}

/** One band of the page: as wide as the window, its own background, one centered column inside. */
function Band({ id, labelledBy, className, children }: { id?: string; labelledBy?: string; className?: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={labelledBy} className={cn("w-full scroll-mt-14 px-4 py-12 md:px-10 lg:py-16", className)}>
      <div className="mx-auto w-full max-w-6xl">{children}</div>
    </section>
  );
}

/**
 * One novel: its image drawn as a book lying on the page, then what it is.
 * With `listen`, the cover is a button that plays a line of the book. Sound
 * starts only on a click or a tap, never on hover: browsers refuse sound a
 * visitor did not ask for, phones have no hover, and sound that starts by
 * itself is a barrier for screen reader users.
 */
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
  listen,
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
  /** Makes the cover a play button. Without onPlay (the line not loaded yet, or no clip) the button is there but disabled, so the cover never changes shape. */
  listen?: { label: string; onPlay?: () => void };
  children?: React.ReactNode;
}) {
  const id = `landing-${image}`;
  // The image is untouched; the book around it is drawn: a line for the spine's hinge and a printed shadow under the board.
  const cover = (
    <div className="relative rounded-r-[3px] rounded-l-[1px] shadow-[3px_4px_0_var(--border)] transition-[transform,box-shadow] duration-300 ease-out motion-safe:group-hover:-translate-y-1 motion-safe:group-hover:-rotate-1 motion-safe:group-hover:shadow-[6px_9px_0_var(--border)]">
      {/* eslint-disable-next-line @next/next/no-img-element -- prerendered 1x and 2x files; next/image would add a request-time optimizer for nothing */}
      <img
        src={`/books/${image}-280.jpg`}
        srcSet={`/books/${image}-280.jpg 1x, /books/${image}-560.jpg 2x`}
        width={140}
        alt={alt}
        decoding="async"
        className={cn("w-full rounded-r-[3px] rounded-l-[1px] border border-foreground/40", ratio)}
      />
      <span aria-hidden="true" className="absolute inset-y-0 left-1.5 w-px bg-foreground/30" />
      {listen && (
        <span
          aria-hidden="true"
          className="absolute right-2 bottom-2 flex h-11 w-11 items-center justify-center rounded-full border border-primary-foreground bg-primary text-primary-foreground transition-transform duration-300 motion-safe:group-hover:scale-110"
        >
          <Volume2 className="h-5 w-5" />
        </span>
      )}
    </div>
  );
  return (
    <Reveal from={from}>
      <article aria-labelledby={id} className="group">
        <div className="flex items-start gap-4 lg:gap-6">
          <figure className="w-[140px] shrink-0 lg:w-[200px]">
            {listen ? (
              <button
                type="button"
                aria-label={listen.label}
                disabled={!listen.onPlay}
                onClick={listen.onPlay}
                className="block w-full cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring disabled:cursor-default"
              >
                {cover}
              </button>
            ) : (
              cover
            )}
            <figcaption className="mt-2 text-xs leading-tight text-muted-foreground">{caption}</figcaption>
          </figure>
          <div className="min-w-0">
            <h3 id={id} lang="es" className="font-serif text-2xl font-bold leading-tight lg:text-3xl">
              {title}
            </h3>
            <p className="mt-1 text-xs font-bold tracking-widest text-muted-foreground uppercase">{printed}</p>
            {badge && <p className="mt-2 inline-block rounded-[2px] border border-foreground px-2 py-0.5 text-xs font-bold">{badge}</p>}
            <p className="mt-2 text-sm leading-relaxed lg:text-base">{about}</p>
            {children}
          </div>
        </div>
      </article>
    </Reveal>
  );
}
