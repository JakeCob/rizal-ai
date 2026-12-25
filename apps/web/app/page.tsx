"use client";

import { useQuery } from "@tanstack/react-query";
import { Flame } from "lucide-react";
import { NextLessonCard } from "@/components/tree/NextLessonCard";
import { ProgressPanel } from "@/components/tree/ProgressPanel";
import { ReviewEntry } from "@/components/tree/ReviewEntry";
import { Divider } from "@/components/motif/Divider";
import { LanguagePicker } from "@/components/LanguagePicker";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { Contents } from "@/components/tree/Contents";
import { ReadingBar } from "@/components/tree/ReadingBar";
import { UnitNav } from "@/components/tree/UnitNav";
import { FeedbackLink } from "@/components/FeedbackLink";
import { getApiClient } from "@/lib/api";
import { useT } from "@/lib/i18n";
import { chaptersRead, nextLesson } from "@/lib/tree/summary";

/**
 * The contents page (D42). Below 768px it is the phone column. From 768px
 * (D38) a parts nav sits beside the contents, and from 1024px a progress column joins them; both
 * read the same tree and me queries, so the extra columns cost no request.
 * data-layout="wide" asks the layout frame for the wider width. From xl the
 * frame is gone and this grid caps itself at 100rem, centered, with the side
 * columns fixed and the contents column taking the rest (plan 011). The lg column
 * widths and gaps carry on through xl, so crossing 1280 never narrows the
 * contents; the wider side columns and gutters start at 2xl (1536).
 */
export default function TreePage() {
  const t = useT();
  const api = getApiClient();
  const tree = useQuery({ queryKey: ["tree"], queryFn: () => api.getTree() });
  const me = useQuery({ queryKey: ["me"], queryFn: () => api.getMe() });
  // Its own key, not the practice page's: refetching here must not reshuffle a
  // session in progress. Always fresh, since items fall due by the minute.
  const due = useQuery({
    queryKey: ["review-due-count"],
    queryFn: async () => (await api.getReviewDue()).items.length,
    staleTime: 0,
  });

  const next = tree.data ? nextLesson(tree.data) : null;
  const chapters = tree.data ? chaptersRead(tree.data.units) : undefined;
  const started = tree.data?.units.some((u) => u.lessons.some((l) => l.status === "done")) ?? false;

  return (
    <div
      data-layout="wide"
      className="flex flex-1 flex-col px-4 md:flex-none md:grid md:grid-cols-[13rem_minmax(0,1fr)] md:gap-x-6 md:px-6 lg:grid-cols-[14rem_minmax(0,1fr)_18rem] lg:gap-x-8 lg:px-8 xl:mx-auto xl:w-full xl:max-w-[100rem] 2xl:grid-cols-[16rem_minmax(0,1fr)_20rem] 2xl:gap-x-12 2xl:px-12"
    >
      <header className="-mx-4 flex h-14 items-center justify-between border-b-2 border-danger px-4 md:col-span-full md:mx-0 md:px-0">
        {/* Rizal as the mark (plan 013, D40): a 32px round portrait before the wordmark, decoration only, so the h1 stays the name. */}
        {/* eslint-disable-next-line @next/next/no-img-element -- a prerendered 32px asset with its own 1x and 2x files; next/image would add a request-time optimizer for nothing */}
        <img
          src="/rizal/portrait-64.png"
          srcSet="/rizal/portrait-64.png 1x, /rizal/portrait-128.png 2x"
          width={32}
          height={32}
          alt=""
          aria-hidden="true"
          decoding="async"
          className="mr-2 size-8 shrink-0 max-[359px]:hidden"
        />
        <h1 className="mr-auto font-script text-3xl leading-none min-[375px]:text-4xl">RizalAI</h1>
        <div className="flex items-center gap-3 text-sm font-extrabold sm:gap-4 lg:hidden" aria-live="polite">
          <span className="flex items-center gap-1 text-gold" aria-label={t.streak}>
            <Flame aria-hidden className="h-5 w-5" />
            {me.data?.streak_count ?? "–"}
          </span>
        </div>
        <LanguagePicker className="ml-2" />
        {/* The theme button (plan 013): the header's right end on every width, also from lg where the stats hide. */}
        <ThemeToggle className="sm:ml-1" />
      </header>
      {/* The sampaguita garland under the stripe (plan 013), above the book title. */}
      <Divider className="mt-2 mb-1 md:col-span-full md:mb-4 xl:mb-6" />

      <div className="hidden md:sticky md:top-8 md:block md:self-start">{tree.data && <UnitNav units={tree.data.units} />}</div>

      <main className="flex flex-1 flex-col">
        {tree.isPending && <ContentsSkeleton />}
        {tree.isError && (
          <p role="alert" className="mt-8 text-center text-danger">
            {t.contentsFailed}
          </p>
        )}
        <ReviewEntry due={due.data} />
        {tree.data && <Contents tree={tree.data} />}
        {/* The AI audio note (plan 015, D44). In a flex column an auto top margin takes the free
            space, so mt-auto on the note, not on the link, keeps the two together at the bottom of
            a short page. text-balance evens out the two lines a phone needs (an older browser just
            wraps); the link's 44px tap area already leaves room above its words. */}
        <p className="mt-auto px-6 pt-3 text-center text-xs text-balance text-muted-foreground">{t.aiVoicesNote}</p>
        <FeedbackLink className="mb-4" />
        <ReadingBar next={next} started={started} />
      </main>

      <aside aria-label={t.yourProgress} className="hidden lg:sticky lg:top-8 lg:flex lg:flex-col lg:gap-4 lg:self-start">
        <ProgressPanel user={me.data} chapters={chapters} />
        {tree.data && <NextLessonCard next={next} />}
      </aside>
    </div>
  );
}

function ContentsSkeleton() {
  const t = useT();
  return (
    <div className="mt-4 flex flex-col gap-5" aria-busy="true" aria-label={t.contentsLoading}>
      <div className="h-10 w-64 animate-pulse self-center rounded-[2px] bg-muted" />
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} className="h-6 w-full animate-pulse rounded-[2px] bg-muted" />
      ))}
    </div>
  );
}
