"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Reveal } from "@/components/motion/Reveal";
import { Band } from "@/components/landing/sections";
import { RizalName, RizalPlate } from "@/components/life/RizalIntro";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/**
 * Rizal's full story, the page at /life (plan 022): who he was, then his
 * family, schooling, travels, loves, writings and last days, each a band of
 * its own with its own background, as on the front page.
 *
 * Frontend notes for a reader who knows Python better:
 * - Every word is in lib/i18n (en.ts and tl.ts). This file only arranges
 *   them, so a correction to a fact is a one line change in those two files.
 * - Each part is a <section> named by its h2, with an id. The list under the
 *   page's title links to those ids, so a reader can jump to one part.
 * - Nothing here waits for the API: the page is plain HTML the server sends.
 *   Only the start link passed in as children asks where to go.
 */
export function LifeStory({ children }: { children?: React.ReactNode }) {
  const t = useT();
  // Why the page watches its own jumps is told at keepRouterState, at the foot of this file.
  useEffect(() => {
    keepRouterState();
    window.addEventListener("hashchange", keepRouterState);
    return () => window.removeEventListener("hashchange", keepRouterState);
  }, []);
  const parts = [
    ["family", t.lifeFamilyTitle],
    ["schooling", t.lifeSchoolTitle],
    ["travels", t.lifeTravelTitle],
    ["loves", t.lifeLovesTitle],
    ["writings", t.lifeWorksTitle],
    ["last-days", t.lifeLastTitle],
  ] as const;
  const school = [
    [t.lifeSchool1Place, t.lifeSchool1When, t.lifeSchool1Told],
    [t.lifeSchool2Place, t.lifeSchool2When, t.lifeSchool2Told],
    [t.lifeSchool3Place, t.lifeSchool3When, t.lifeSchool3Told],
    [t.lifeSchool4Place, t.lifeSchool4When, t.lifeSchool4Told],
    [t.lifeSchool5Place, t.lifeSchool5When, t.lifeSchool5Told],
  ] as const;
  const travels = [
    [t.lifeTravel1When, t.lifeTravel1Told],
    [t.lifeTravel2When, t.lifeTravel2Told],
    [t.lifeTravel3When, t.lifeTravel3Told],
    [t.lifeTravel4When, t.lifeTravel4Told],
    [t.lifeTravel5When, t.lifeTravel5Told],
    [t.lifeTravel6When, t.lifeTravel6Told],
    [t.lifeTravel7When, t.lifeTravel7Told],
  ] as const;
  const loves = [
    [t.lifeLove1Name, t.lifeLove1Told],
    [t.lifeLove2Name, t.lifeLove2Told],
    [t.lifeLove3Name, t.lifeLove3Told],
    [t.lifeLove4Name, t.lifeLove4Told],
  ] as const;
  const dates = [
    ["1861", t.life1861],
    ["1887", t.life1887],
    ["1891", t.life1891],
    ["1892", t.life1892],
    ["1896", t.life1896],
  ] as const;
  const siblings = t.lifeSiblings.split(", ");

  return (
    <>
      {/* Who he was: the title of the page, in the header's navy. */}
      <Band labelledBy="life-title" className="brand-bar py-10 md:py-14">
        <div className="mx-auto flex w-full max-w-4xl flex-col items-center gap-6 text-center md:flex-row md:items-start md:gap-10 md:text-left">
          <RizalPlate className="w-28 md:w-40" eager />
          <div className="min-w-0">
            <RizalName as="h1" id="life-title" on="bar" className="landing-rise" />
            <span aria-hidden="true" className="landing-rise mx-auto mt-5 block h-0.5 w-20 bg-gold [--rise-delay:80ms] md:mx-0" />
            <p className="landing-rise mt-5 text-base leading-relaxed text-pretty [--rise-delay:160ms] lg:text-lg">{t.lifePreview}</p>
            <nav aria-label={t.lifeOnThisPage} className="landing-rise mt-5 [--rise-delay:240ms]">
              <ul className="flex flex-wrap justify-center gap-x-1 md:-ml-3 md:justify-start">
                {parts.map(([id, title]) => (
                  <li key={id}>
                    <a
                      href={`#${id}`}
                      onClick={onJump}
                      className="flex min-h-11 items-center px-3 text-sm font-bold text-gold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      {title}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </div>
      </Band>

      <Part id="family" title={t.lifeFamilyTitle} className="bg-background">
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-x-12">
          <div className="flex flex-col gap-4">
            <Told>{t.lifeFamily1}</Told>
            <Told>{t.lifeFamily2}</Told>
            <Told>{t.lifeFamily3}</Told>
          </div>
          <div className="mt-8 lg:mt-0">
            <p id="life-siblings" className="text-xs font-bold tracking-widest text-muted-foreground uppercase">
              {t.lifeSiblingsTitle}
            </p>
            <ol aria-labelledby="life-siblings" className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 font-serif text-lg lg:grid-cols-1">
              {siblings.map((name, i) => {
                // Rizal himself, the seventh: marked for the eye and for a screen reader.
                const himself = i === 6;
                return (
                  <li key={name} aria-current={himself ? "true" : undefined} className={cn("flex items-baseline gap-2", himself && "font-bold text-primary-text")}>
                    <span aria-hidden="true" className="w-6 shrink-0 text-right text-sm tabular-nums text-muted-foreground">
                      {i + 1}
                    </span>
                    {name}
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </Part>

      <Part id="schooling" title={t.lifeSchoolTitle} className="border-y border-border bg-card bg-calado">
        <ol className="grid gap-4 md:grid-cols-2">
          {school.map(([place, when, told]) => (
            <li key={place} className="rounded-sm border border-border bg-background p-4">
              <p className="text-xs font-bold tracking-widest text-muted-foreground uppercase">{when}</p>
              <h3 className="mt-1 font-serif text-xl leading-tight font-bold">{place}</h3>
              <p className="mt-2 text-base leading-relaxed">{told}</p>
            </li>
          ))}
        </ol>
      </Part>

      <Part id="travels" title={t.lifeTravelTitle} className="bg-background">
        <dl className="relative flex flex-col gap-6 border-l-2 border-gold pl-6">
          {travels.map(([when, told]) => (
            // The dot on the line is drawn by the row itself (a ::before), so the list holds nothing but terms and what is told of them.
            <div
              key={when + told}
              className="relative before:absolute before:top-2 before:-left-[calc(1.5rem+7px)] before:size-3 before:rounded-full before:border-2 before:border-gold before:bg-background"
            >
              <dt className="font-serif text-xl font-bold tabular-nums text-primary-text">{when}</dt>
              <dd className="mt-1 font-serif text-lg leading-snug">{told}</dd>
            </div>
          ))}
        </dl>
      </Part>

      <Part id="loves" title={t.lifeLovesTitle} className="border-y border-border bg-desk">
        <ul className="grid gap-4 md:grid-cols-2">
          {loves.map(([name, told]) => (
            <li key={name} className="rounded-sm border border-border bg-background p-4">
              <h3 className="font-serif text-xl leading-tight font-bold">{name}</h3>
              <p className="mt-2 text-base leading-relaxed">{told}</p>
            </li>
          ))}
        </ul>
        <p className="mt-6 text-sm leading-relaxed text-muted-foreground">{t.lifeLovesOthers}</p>
      </Part>

      <Part id="writings" title={t.lifeWorksTitle} className="bg-background">
        <ul className="flex list-disc flex-col gap-3 pl-5 font-serif text-lg leading-snug marker:text-gold">
          <li>{t.lifeWorks1}</li>
          <li>{t.lifeWorks2}</li>
          <li>{t.lifeWorks3}</li>
          <li>{t.lifeWorks4}</li>
        </ul>
        <Link
          href="/works"
          className="mt-4 inline-flex min-h-11 items-center text-base font-bold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {t.lifeSeeWorks}
        </Link>
      </Part>

      <Part id="last-days" title={t.lifeLastTitle} className="flex-1 border-t border-border bg-card bg-calado">
        <div className="flex flex-col gap-4">
          <Told>{t.lifeLast1}</Told>
          <Told>{t.lifeLast2}</Told>
          <Told>{t.lifeLast3}</Told>
        </div>
        <p id="life-dates" className="mt-10 text-xs font-bold tracking-widest text-muted-foreground uppercase">
          {t.lifeAtAGlance}
        </p>
        <dl aria-labelledby="life-dates" className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 gap-y-3">
          {dates.map(([year, told]) => (
            <div key={year} className="contents">
              <dt className="font-serif text-xl font-bold tabular-nums text-primary-text">{year}</dt>
              <dd className="font-serif text-lg leading-snug">{told}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-10 text-sm text-muted-foreground">
          <Link href="/contact" className="inline-flex min-h-11 items-center underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
            {t.lifeCorrections}
          </Link>
        </p>
        <div className="mt-4 flex w-full flex-col items-center">{children}</div>
      </Part>
    </>
  );
}

/**
 * A plain #part link makes a history entry that carries nothing, and the Next
 * router ignores such an entry: Back to it from another page changed the
 * address and left the other page on screen. The jump stays the browser's own
 * (its scroll, and the keyboard's place after it). The page remembers what the
 * router keeps on its entries and gives it to any entry found without it.
 *
 * It never writes a state it has not read from the router: Next takes a write
 * without its own mark for a move of its own, and reloads the page when Back
 * lands on such an entry.
 */
let routerState: unknown = null;

function keepRouterState() {
  const now: unknown = window.history.state;
  if (now != null) routerState = now;
  else if (routerState != null) window.history.replaceState(routerState, "", window.location.href);
}

/**
 * Browsers do not agree on when the jump is made. Chromium, WebKit and Firefox
 * from 160 make it before a timer set in the click runs. Firefox up to 159
 * makes it after that timer, so the look is taken again one timer later. The
 * second look is also the only one that helps there when the same link is
 * clicked twice, which fires no hashchange (the page listens for that too).
 */
function onJump() {
  keepRouterState();
  setTimeout(() => {
    keepRouterState();
    setTimeout(keepRouterState, 0);
  }, 0);
}

/** One part of the story: a band named by its h2, with one reading column that slides in when scrolled to. */
function Part({ id, title, className, children }: { id: string; title: string; className?: string; children: React.ReactNode }) {
  return (
    <Band id={id} labelledBy={`life-${id}`} className={className}>
      <Reveal className="mx-auto w-full max-w-4xl">
        <h2 id={`life-${id}`} className="rule-double mb-6 inline-block pb-1 font-script text-4xl leading-tight lg:text-5xl">
          {title}
        </h2>
        {children}
      </Reveal>
    </Band>
  );
}

/** A paragraph of the story, in the book face at a reading size. */
function Told({ children }: { children: React.ReactNode }) {
  return <p className="font-serif text-lg leading-relaxed text-pretty">{children}</p>;
}
