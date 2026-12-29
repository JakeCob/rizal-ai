"use client";

import { SitePage } from "@/components/SitePage";
import { TalkSection } from "@/components/landing/sections";

/** Talk in the menu (plan 021): talking to Rizal is not built yet (plan 018), and the page says so. */
export default function TalkPage() {
  return (
    <SitePage>
      <TalkSection heading="h1" className="flex-1" />
    </SitePage>
  );
}
