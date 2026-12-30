"use client";

import Link from "next/link";
import { Band } from "@/components/landing/sections";
import { useT } from "@/lib/i18n";
import type { Messages } from "@/lib/i18n/en";
import { talkIsLive } from "@/lib/talk/live";
import { cn } from "@/lib/utils";

/** The names of the strings that are plain text (some messages are functions that take a count). */
type Key = { [K in keyof Messages]: Messages[K] extends string ? K : never }[keyof Messages];

/**
 * The parts of the notice, in reading order: an id for the address bar, the
 * string that names the part, and the string that tells it. The chat's part
 * is not here, because what it says depends on how the site was built.
 */
const BEFORE_TALK: [string, Key, Key][] = [
  ["account", "privacyAccountTitle", "privacyAccount"],
  ["browser", "privacyBrowserTitle", "privacyBrowser"],
  ["server", "privacyServerTitle", "privacyServer"],
  ["hosts", "privacyHostsTitle", "privacyHosts"],
];
const AFTER_TALK: [string, Key, Key][] = [
  ["feedback", "privacyFeedbackTitle", "privacyFeedback"],
  ["no-ads", "privacyNoAdsTitle", "privacyNoAds"],
];

const TOLD = "mt-2 text-base leading-relaxed text-pretty";

/**
 * What RizalAI knows about a reader, in plain words (plan 033; plan 018,
 * behavior 10). Every sentence here was checked against the code or the
 * live site before it was written, and a change to what is kept, or to
 * where a question is sent, has to change this page in the same pull
 * request (docs/deploy.md, section 4b).
 *
 * The chat's part has two texts. A build with the chat's switch off
 * (lib/talk/live.ts) says that nothing typed leaves the browser, which is
 * true of the stand-in; a build with it on says where questions go. So the
 * page can never tell a reader of one build what is true of the other.
 *
 * Each part is a <section> named by its h2, so a screen reader can list the
 * parts and jump to one. The text is one narrow column, set left, because a
 * notice is read, not looked at.
 */
export function PrivacyNotice({ className }: { className?: string }) {
  const t = useT();
  return (
    <Band labelledBy="privacy-title" className={cn("bg-background py-10 lg:py-14", className)}>
      <div className="mx-auto w-full max-w-2xl">
        <h1 id="privacy-title" className="font-script text-5xl leading-none lg:text-6xl">
          {t.privacyTitle}
        </h1>
        <p className="mt-4 text-lg leading-relaxed text-pretty">{t.privacyAbout}</p>
        {BEFORE_TALK.map(([id, title, told]) => (
          <Part key={id} id={id} title={t[title]}>
            <p className={TOLD}>{t[told]}</p>
          </Part>
        ))}
        <Part id="talk" title={t.privacyTalkTitle}>
          <p className={TOLD}>{talkIsLive() ? t.privacyTalkLive : t.privacyTalkSample}</p>
        </Part>
        {AFTER_TALK.map(([id, title, told]) => (
          <Part key={id} id={id} title={t[title]}>
            <p className={TOLD}>{t[told]}</p>
          </Part>
        ))}
        <Part id="ask" title={t.privacyAskTitle}>
          <p className={TOLD}>{t.privacyAsk}</p>
          <Link
            href="/contact"
            className="mt-1 inline-flex min-h-11 items-center font-bold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {t.navContact}
          </Link>
        </Part>
        <p className="mt-8 text-sm text-muted-foreground">{t.privacyUpdated}</p>
      </div>
    </Band>
  );
}

function Part({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`privacy-${id}`} className="mt-8 scroll-mt-16">
      <h2 id={`privacy-${id}`} className="text-xl leading-snug font-bold">
        {title}
      </h2>
      {children}
    </section>
  );
}
