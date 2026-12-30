import type { Metadata } from "next";
import { en } from "@/lib/i18n/en";
import { pageMeta } from "@/lib/site/share";

/** The page's name in the browser's tab, and what a shared link to it shows (lib/site/share.ts); why it lives in a layout is told in app/layout.tsx. */
export const metadata: Metadata = pageMeta({
  title: en.talkTitle,
  description: "Ask Piso, an AI character of José Rizal, about his life and his books. The answers are written by AI. They are not Rizal's own words.",
  path: "/talk",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
