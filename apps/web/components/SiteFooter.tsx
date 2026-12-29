"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { PAGES } from "@/components/SiteNav";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const LINK =
  "flex min-h-11 items-center px-3 text-sm text-muted-foreground underline underline-offset-4 aria-[current]:font-bold aria-[current]:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/**
 * The menu at the foot of a page (plan 021): Home, then the header's five
 * pages. The header's menu is hidden below 1024px, so on a phone and a tablet
 * this is the way from one page to another; it is shown at every width.
 *
 * The links are 44px tall for a thumb, and the row wraps, so six entries fit
 * a 375px screen in two or three lines with no sideways scroll.
 */
export function SiteFooter({ className }: { className?: string }) {
  const t = useT();
  const pathname = usePathname();
  const links = [{ href: "/", text: t.navHome }, ...PAGES.map(({ href, label }) => ({ href, text: t[label] }))];
  return (
    <footer className={cn("w-full", className)}>
      <nav aria-label={t.footerNavLabel} className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-center">
        {links.map(({ href, text }) => (
          <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined} className={LINK}>
            {text}
          </Link>
        ))}
      </nav>
    </footer>
  );
}
