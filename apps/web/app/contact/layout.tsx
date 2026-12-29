import type { Metadata } from "next";
import { en } from "@/lib/i18n/en";

/** The page's name in the browser's tab; why it lives in a layout is told in app/layout.tsx. */
export const metadata: Metadata = { title: en.contactTitle };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
