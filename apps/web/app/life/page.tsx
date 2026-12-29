"use client";

import { SitePage } from "@/components/SitePage";
import { StartLink } from "@/components/landing/StartLink";
import { LifeSection } from "@/components/landing/sections";

/** Life in the menu (plan 021): Rizal's life in five dated moments, as on the front page, ending in the same start link. */
export default function LifePage() {
  return (
    <SitePage>
      <LifeSection heading="h1" className="flex-1">
        <StartLink />
      </LifeSection>
    </SitePage>
  );
}
