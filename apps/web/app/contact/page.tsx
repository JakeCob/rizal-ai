"use client";

import { SitePage } from "@/components/SitePage";
import { ContactSection } from "@/components/landing/sections";

/** Contact in the menu (plan 021): the feedback link and the note on the AI voices. */
export default function ContactPage() {
  return (
    <SitePage>
      <ContactSection heading="h1" className="flex-1" />
    </SitePage>
  );
}
