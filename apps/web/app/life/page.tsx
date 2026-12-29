"use client";

import { SitePage } from "@/components/SitePage";
import { StartLink } from "@/components/landing/StartLink";
import { LifeStory } from "@/components/life/LifeStory";

/** Life in the menu (plan 022): Rizal's full story in parts, ending in the same start link as the front page. */
export default function LifePage() {
  return (
    <SitePage>
      <LifeStory>
        <StartLink />
      </LifeStory>
    </SitePage>
  );
}
