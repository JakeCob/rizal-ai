"use client";

import { useQuery } from "@tanstack/react-query";
import { NextLessonCard } from "@/components/tree/NextLessonCard";
import { ReviewEntry } from "@/components/tree/ReviewEntry";
import { Divider } from "@/components/motif/Divider";
import { SiteFoot, SiteHeader } from "@/components/SitePage";
import { Contents } from "@/components/tree/Contents";
import { CLEAR_OF_READING_BAR, ON_READING_BAR, ReadingBar } from "@/components/tree/ReadingBar";
import { UnitNav } from "@/components/tree/UnitNav";
import { FeedbackLink } from "@/components/FeedbackLink";
import { TalkSpot } from "@/components/talk/TalkSpot";
import { getApiClient } from "@/lib/api";
import { useT } from "@/lib/i18n";
import { nextLesson } from "@/lib/tree/summary";

/**
 * The contents page (D42), at /chapters since the front page took the home
 * address (plan 017). Below 768px it is the phone column. From 768px
 * (D38) a parts nav sits beside the contents, and from 1024px a next-lesson column joins them; both
 * read the same tree query, so the extra columns cost no request.
 * data-layout="wide" asks the layout frame for the wider width. The navy bar
 * and the band at the foot are the ones every page has (SiteHeader and
 * SiteFoot, plan 022), outside the columns. The columns keep the same side
 * padding as the bar at every width, so the parts list starts under the logo:
 * 2.5rem inside the card from 768px, and from 1280px, where the frame is gone,
 * whatever centers the site's 72rem column in the window. The side columns
 * are fixed and the contents column takes the rest (plan 011); crossing 1280
 * widens the contents, never narrows them.
 *
 * The chat's round button (plan 023) has two places here, one for each side
 * of 1024px, and only the one for the screen's side is ever drawn
 * (components/talk/TalkButton.tsx), so the page holds one button. Under
 * 1024px the foot of the screen belongs to the start bar: the button's place
 * is right before the bar, and it sticks as high as the bar is tall, so it
 * rides on the bar. From 1024px there is no bar, and its place is before the
 * foot menu as on every other page. Both are nothing until the chat is on.
 */
export default function ChaptersPage() {
  const t = useT();
  const api = getApiClient();
  const tree = useQuery({ queryKey: ["tree"], queryFn: () => api.getTree() });
  // Its own key, not the practice page's: refetching here must not reshuffle a
  // session in progress. Always fresh, since items fall due by the minute.
  const due = useQuery({
    queryKey: ["review-due-count"],
    queryFn: async () => (await api.getReviewDue()).items.length,
    staleTime: 0,
  });

  const next = tree.data ? nextLesson(tree.data) : null;
  const started = tree.data?.units.some((u) => u.lessons.some((l) => l.status === "done")) ?? false;

  return (
    // The root crosses the body's gutters from 1280px, so the bar is the same bar, in the same place, as on every
    // other page (plan 022). The three columns are the grid inside it, which keeps the gutters the root gave up.
    <div data-layout="wide" className="flex flex-1 flex-col xl:-mx-6">
      {/* The wordmark is this page's h1: the contents have no other title above the book's. */}
      <SiteHeader wordmark="h1" />
      <div className="flex flex-1 flex-col px-4 md:flex-none md:grid md:grid-cols-[13rem_minmax(0,1fr)] md:gap-x-6 md:px-10 lg:grid-cols-[14rem_minmax(0,1fr)_18rem] lg:gap-x-8 xl:px-[max(2.5rem,calc((100%-72rem)/2))]">
        {/* The sampaguita garland under the stripe (plan 013), above the book title. */}
        <Divider className="mt-2 mb-1 md:col-span-full md:mb-4 xl:mb-6" />

        <div className="hidden md:sticky md:top-8 md:block xl:top-22 md:self-start">{tree.data && <UnitNav units={tree.data.units} />}</div>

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
          <FeedbackLink className={CLEAR_OF_READING_BAR} />
          {/* Not while the contents load: the bar comes with them, and a button that was already there would
              jump up by the bar's height. With no bar (every chapter read, or the contents failed) the button
              sticks at the foot of the screen like everywhere else. */}
          {!tree.isPending && <TalkSpot at="under-lg" where="bar" stick={next ? ON_READING_BAR : undefined} />}
          <ReadingBar next={next} started={started} />
        </main>

        <aside aria-label={t.upNext} className="hidden lg:sticky lg:top-8 lg:flex xl:top-22 lg:flex-col lg:gap-4 lg:self-start">
          {tree.data && <NextLessonCard next={next} />}
        </aside>
      </div>
      {/* The menu again, for the widths where the header has none; its Home is the way back to the front page
          (plan 021). The same band as on every other page, after the columns (plan 022). On a phone the start
          button above stays at the bottom of the screen until the page's end, then rests on this band. */}
      <TalkSpot at="from-lg" />
      <SiteFoot />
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
