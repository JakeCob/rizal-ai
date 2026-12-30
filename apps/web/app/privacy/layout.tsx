import type { Metadata } from "next";
import { en } from "@/lib/i18n/en";
import { pageMeta } from "@/lib/site/share";

/** The page's name in the browser's tab, and what a shared link to it shows (lib/site/share.ts); why it lives in a layout is told in app/layout.tsx. */
export const metadata: Metadata = pageMeta({ title: en.privacyTitle, description: en.privacyAbout, path: "/privacy" });

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
