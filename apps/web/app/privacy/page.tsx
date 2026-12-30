"use client";

import { SitePage } from "@/components/SitePage";
import { PrivacyNotice } from "@/components/privacy/PrivacyNotice";

/** Privacy (plan 033): what RizalAI knows about a reader. It is in the menu at the foot of every page, not in the header's. */
export default function PrivacyPage() {
  return (
    <SitePage>
      <PrivacyNotice className="flex-1" />
    </SitePage>
  );
}
