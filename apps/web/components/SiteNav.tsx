"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useT } from "@/lib/i18n";
import type { Messages } from "@/lib/i18n/en";

/** The pages of the menu, in order: the address and the string that names it. The footer's menu lists the same. */
export const PAGES = [
  { href: "/works", label: "navWorks" },
  { href: "/life", label: "navLife" },
  { href: "/talk", label: "navTalk" },
  { href: "/quiz", label: "navQuiz" },
  { href: "/contact", label: "navContact" },
] as const satisfies readonly { href: string; label: keyof Messages }[];

/** One entry of the menu in the header bar; the colors are the bar's own. */
const LINK =
  "flex min-h-11 items-center px-3 text-sm font-bold text-foreground underline-offset-8 hover:underline aria-[current]:underline aria-[current]:decoration-gold aria-[current]:decoration-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/**
 * The menu in the header bar: Works, Life, Talk, Quiz, Contact (plan 017; the
 * names are the owner's). Each is a page of its own (plan 021), so the menu is
 * five ordinary links, the same on every page. The entry for the page being
 * read is underlined and announced as the current page.
 *
 * Hidden below 1024px, where the bar has no room for five entries: there the
 * bar has a button that opens the same pages as a list (SiteMenu, plan 025).
 * The menu at the foot of the page (SiteFooter) is there at every width.
 */
export function SiteNav() {
  const t = useT();
  const pathname = usePathname();
  return (
    <nav aria-label={t.navLabel} className="hidden items-center lg:flex">
      {PAGES.map(({ href, label }) => (
        <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined} className={LINK}>
          {t[label]}
        </Link>
      ))}
    </nav>
  );
}
