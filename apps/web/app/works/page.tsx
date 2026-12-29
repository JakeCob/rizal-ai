"use client";

import Link from "next/link";
import { SitePage } from "@/components/SitePage";
import { NovelsSection } from "@/components/landing/sections";
import { useT } from "@/lib/i18n";

/** Works in the menu (plan 021): the two novels, as on the front page, as a page of its own, then the way to the chapters. */
export default function WorksPage() {
  const t = useT();
  return (
    <SitePage>
      <NovelsSection heading="h1" className="flex-1">
        <div className="mt-10 flex justify-center">
          <Link
            href="/chapters"
            className="flex min-h-11 items-center px-3 text-sm text-foreground underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {t.seeAllChapters}
          </Link>
        </div>
      </NovelsSection>
    </SitePage>
  );
}
