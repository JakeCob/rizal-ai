"use client";

import { useSyncExternalStore } from "react";
import { Square, Volume2 } from "lucide-react";
import { Reveal } from "@/components/motion/Reveal";
import { FeedbackLink } from "@/components/FeedbackLink";
import { play, playing, stop, subscribe } from "@/lib/audio/player";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/**
 * The bands below the front page's title: the novels, Rizal's life, talking
 * to Rizal and contact. Each is also a page of its own (plan 021), so each
 * is a component here, used twice: by the front page (components/landing/
 * Landing.tsx) with its title as an h2, and by its page (app/works and so on)
 * with the same title as that page's h1.
 */
type SectionProps = {
  /** The title's element: h2 on the front page, whose h1 is its own title; h1 on the section's own page. */
  heading: "h1" | "h2";
  /** Added to the band: a page lets its one band fill the window with flex-1. */
  className?: string;
};

/** The works, on the page's own paper. One column on a phone and a tablet; from 1024px the two novels sit side by side. */
export function NovelsSection({ heading: Heading, className, children }: SectionProps & { children?: React.ReactNode }) {
  const t = useT();
  // One level under the section's own title, so no level is skipped on either page.
  const titleAs = Heading === "h1" ? "h2" : "h3";
  return (
    <Band id="works" labelledBy="landing-novels" className={cn("bg-background", className)}>
      <Heading id="landing-novels" className="text-center font-script text-5xl leading-none lg:text-6xl">
        {t.theNovels}
      </Heading>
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
          listen={{ label: t.listenSynopsis, url: "/audio/synopsis-noli.mp3" }}
          titleAs={titleAs}
        >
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
          listen={{ label: t.listenSynopsis, url: "/audio/synopsis-fili.mp3" }}
          titleAs={titleAs}
          badge={t.comingLater}
        />
      </div>
      {children}
    </Band>
  );
}

/** His life, on the darker card paper with the calado pattern. */
export function LifeSection({ heading: Heading, className, children }: SectionProps & { children?: React.ReactNode }) {
  const t = useT();
  return (
    <Band id="life" labelledBy="landing-life" className={cn("border-y border-border bg-card bg-calado", className)}>
      <Reveal className="mx-auto w-full max-w-3xl">
        <div className="flex items-start justify-between gap-4">
          <Heading id="landing-life" className="rule-double pb-1 font-script text-4xl leading-tight lg:text-5xl">
            {t.lifeTitle}
          </Heading>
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
        <div className="mt-10 flex w-full flex-col items-center">{children}</div>
      </Reveal>
    </Band>
  );
}

/** Talking to Rizal, in navy again. Not built yet (plan 018 holds the draft): named here so a visitor knows it is coming, and told plainly that it will be an AI character. */
export function TalkSection({ heading: Heading, className }: SectionProps) {
  const t = useT();
  return (
    <Band id="talk" labelledBy="landing-talk" className={cn("brand-bar", className)}>
      <Reveal className="flex flex-col items-center text-center">
        <Heading id="landing-talk" className="font-script text-5xl leading-none text-gold lg:text-6xl">
          {t.talkTitle}
        </Heading>
        <p className="mt-4 inline-block rounded-[2px] border border-foreground px-2 py-0.5 text-xs font-bold">{t.comingLater}</p>
        <p className="mt-4 max-w-[46ch] text-base leading-relaxed text-balance">{t.talkAbout}</p>
      </Reveal>
    </Band>
  );
}

/** Contact and the small print, on the desk color. The menu at the foot of the page follows it on the same color. On its own page the title is the page's, so it is set as one; on the front page it stays a small label. */
export function ContactSection({ heading: Heading, className }: SectionProps) {
  const t = useT();
  return (
    <Band id="contact" labelledBy="landing-contact" className={cn("bg-desk py-10 lg:py-12", className)}>
      <div className="flex flex-col items-center text-center">
        <Heading
          id="landing-contact"
          className={Heading === "h1" ? "font-script text-5xl leading-none lg:text-6xl" : "text-xs font-bold tracking-widest text-muted-foreground uppercase"}
        >
          {t.contactTitle}
        </Heading>
        <p className={Heading === "h1" ? "mt-4 text-base" : "mt-2 text-sm"}>{t.contactAbout}</p>
        <FeedbackLink />
        <p className="pt-4 text-xs text-balance text-muted-foreground">{t.aiVoicesNote}</p>
      </div>
    </Band>
  );
}

/** One band of the page: as wide as the window, its own background, one centered column inside. */
export function Band({ id, labelledBy, className, children }: { id?: string; labelledBy?: string; className?: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={labelledBy} className={cn("w-full scroll-mt-14 px-4 py-12 md:px-10 lg:py-16", className)}>
      <div className="mx-auto w-full max-w-6xl">{children}</div>
    </section>
  );
}

/**
 * One novel: its image drawn as a book lying on the page, then what it is.
 * With `listen`, the cover is a button that plays a synopsis of the book, read by the
 * lessons' narrator (an AI voice, in Tagalog). It is a toggle: a press plays
 * the clip, a press while it plays stops it, and aria-pressed says which, so
 * its name never changes. Which clip is playing is the audio player's to
 * know (lib/audio/player.ts), not this button's: pressing the other cover,
 * the clip ending, or a clip that fails all turn this one off again. Sound
 * starts only on a click or a tap, never on hover: browsers refuse sound a
 * visitor did not ask for, phones have no hover, and sound that starts by
 * itself is a barrier for screen reader users.
 */
export function Book({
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
  titleAs: Title = "h3",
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
  /** Makes the cover a button that plays, and on a second press stops, the clip at `url`: a file of the site's own, so it never waits on the API. */
  listen?: { label: string; url: string };
  /** The title's element: one level under the title of the section the book is in. */
  titleAs?: "h2" | "h3";
  children?: React.ReactNode;
}) {
  const id = `landing-${image}`;
  // The server and the first paint say "not playing": nothing plays before a press.
  const now = useSyncExternalStore(subscribe, playing, () => null);
  const isPlaying = listen !== undefined && now === listen.url;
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
          {isPlaying ? <Square className="h-4 w-4 fill-current" /> : <Volume2 className="h-5 w-5" />}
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
                aria-pressed={isPlaying}
                onClick={() => (isPlaying ? stop() : play(listen.url))}
                className="block w-full cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
              >
                {cover}
              </button>
            ) : (
              cover
            )}
            <figcaption className="mt-2 text-xs leading-tight text-muted-foreground">{caption}</figcaption>
          </figure>
          <div className="min-w-0">
            <Title id={id} lang="es" className="font-serif text-2xl font-bold leading-tight lg:text-3xl">
              {title}
            </Title>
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
