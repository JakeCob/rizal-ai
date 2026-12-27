"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { NextLessonCard } from "@/components/tree/NextLessonCard";
import { ReviewEntry } from "@/components/tree/ReviewEntry";
import { Divider } from "@/components/motif/Divider";
import { BrandHeader } from "@/components/BrandHeader";
import { SiteNav } from "@/components/SiteNav";
import { Landing } from "@/components/landing/Landing";
import { Contents } from "@/components/tree/Contents";
import { ReadingBar } from "@/components/tree/ReadingBar";
import { UnitNav } from "@/components/tree/UnitNav";
import { FeedbackLink } from "@/components/FeedbackLink";
import { getApiClient } from "@/lib/api";
import { useT } from "@/lib/i18n";
import { nextLesson } from "@/lib/tree/summary";
import { markVisited, useVisited } from "@/lib/visit";

/**
 * The contents page (D42). Below 768px it is the phone column. From 768px
 * (D38) a parts nav sits beside the contents, and from 1024px a next-lesson column joins them; both
 * read the same tree query, so the extra columns cost no request.
 * data-layout="wide" asks the layout frame for the wider width. From xl the
 * frame is gone and this grid caps itself at 100rem, centered, with the side
 * columns fixed and the contents column taking the rest (plan 011). The lg column
 * widths and gaps carry on through xl, so crossing 1280 never narrows the
 * contents; the wider side columns and gutters start at 2xl (1536).
 */
export default function HomePage() {
  const visited = useVisited();
  return visited ? <TreePage /> : <FirstVisit />;
}

/**
 * The home address for a browser that has not started yet (plan 017): the
 * landing page. It asks for the tree as the contents page does (same cache
 * key, so no second request), and a learner from before the landing page
 * existed, who has a chapter read and no mark stored, is marked here and so
 * moved on to the contents.
 */
function FirstVisit() {
  const api = getApiClient();
  const tree = useQuery({ queryKey: ["tree"], queryFn: () => api.getTree() });
  const started = tree.data?.units.some((u) => u.lessons.some((l) => l.status === "done")) ?? false;
  useEffect(() => {
    if (started) markVisited();
  }, [started]);
  return <Landing home />;
}

function TreePage() {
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
    <div
      data-layout="wide"
      className="flex flex-1 flex-col px-4 md:flex-none md:grid md:grid-cols-[13rem_minmax(0,1fr)] md:gap-x-6 md:px-6 lg:grid-cols-[14rem_minmax(0,1fr)_18rem] lg:gap-x-8 lg:px-8 xl:mx-auto xl:w-full xl:max-w-[100rem] 2xl:grid-cols-[16rem_minmax(0,1fr)_20rem] 2xl:gap-x-12 2xl:px-12"
    >
      <BrandHeader className="-mx-4 px-4 md:col-span-full md:-mx-6 md:px-6 lg:-mx-8 lg:px-8 2xl:-mx-12 2xl:px-12">
        <SiteNav />
      </BrandHeader>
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
        <FeedbackLink />
        {/* The way back to the landing page for someone who is past it (plan 017). Under the feedback link, so the note and that link stay together. */}
        <Link
          href="/about"
          className="mb-4 flex min-h-11 items-center justify-center self-center px-3 text-sm text-muted-foreground underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {t.aboutRizalAI}
        </Link>
        <ReadingBar next={next} started={started} />
      </main>

      <aside aria-label={t.upNext} className="hidden lg:sticky lg:top-8 lg:flex lg:flex-col lg:gap-4 lg:self-start">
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
