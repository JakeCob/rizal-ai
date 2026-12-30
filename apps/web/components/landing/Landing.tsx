"use client";

import Link from "next/link";
import { SitePage } from "@/components/SitePage";
import { useT } from "@/lib/i18n";
import { useTalkOn } from "@/lib/talk/switch";
import { Band, ContactSection, LifeSection, NovelsSection, TalkSection } from "./sections";
import { StartLink } from "./StartLink";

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
 *   the page reads before any request finishes. Only one thing waits for the
 *   API: where the start link points. The synopsis each cover plays is a file
 *   of the site's own (public/audio, plan 020), so it never waits.
 * - The start link (StartLink.tsx) shares its requests with the contents and
 *   lesson pages, and points at the contents if the API is slow or down.
 *   Nothing on the page is an error state.
 * - The header, the menu at the foot and the frame around them are SitePage's,
 *   shared with the pages of the menu (plan 021). The four lower bands are in
 *   sections.tsx. Three are also pages of their own; the Rizal band leads to
 *   his full story at /life (plan 022).
 * - Motion (the title rising in, the bands sliding in on scroll) is described
 *   in components/motion/Reveal.tsx and at the end of app/globals.css.
 */
export function Landing() {
  const t = useT();
  // True in a browser that shows the chat (every one, unless a device chose ?talk=off): the Talk band then invites to it.
  const talkOn = useTalkOn();
  return (
    // The logo goes to the top of this page; the id is what "#top" points at.
    <SitePage id="top" data-landing home="#top">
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
            <StartLink holdsTalk />
            {/* Marked like the start button: the chat's coin stays away while it would lie on this link (components/talk/TalkButton.tsx). */}
            <Link
              href="/chapters"
              data-talk-waits=""
              className="flex min-h-11 items-center px-3 text-sm text-foreground underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {t.seeAllChapters}
            </Link>
          </div>
        </div>
      </Band>

      <NovelsSection heading="h2" />
      <LifeSection />
      <TalkSection heading="h2" invites={talkOn} />
      <ContactSection heading="h2" />
    </SitePage>
  );
}
