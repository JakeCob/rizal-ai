import Link from "next/link";
import { LanguagePicker } from "@/components/LanguagePicker";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { cn } from "@/lib/utils";

/**
 * The navy bar with the logo mark, the wordmark, the language picker and the
 * theme button (plan 016, D46). Each page that has the bar draws it through SiteHeader
 * (components/SitePage.tsx, plan 022), which passes the padding that lines the
 * logo and the buttons up with the page's column. Children go between the
 * wordmark and the language picker: the top menu goes there. `end` goes after
 * the theme button: the menu button of a narrow window (plan 025).
 *
 * The wordmark is a link to the front page (`home`: "/" from the
 * contents, "#top" on the front page itself). The logo mark before it is a
 * second link to the same place, so a click on either works.
 */
export function BrandHeader({
  className,
  children,
  end,
  home = "/",
  wordmark: Wordmark = "h1",
}: {
  className?: string;
  children?: React.ReactNode;
  /** What closes the bar, after the theme button: the menu button of a narrow window (plan 025). */
  end?: React.ReactNode;
  home?: string;
  /** The wordmark's element: the page's h1, except on the front page, whose h1 is its title. */
  wordmark?: "h1" | "p";
}) {
  return (
    <header className={cn("brand-bar flex h-14 items-center justify-between", className)}>
      {/* The logo as the mark: the face and sun cut round from the owner's logo, 32px, before the wordmark; decoration only, so the h1 stays the name. */}
      {/* The mark is a second way to the same place as the wordmark's link, for the pointer only: hidden from
          screen readers and out of the tab order, so the link is announced once. "contents" gives the link no box of
          its own, so the mark sits exactly where it did. */}
      <Link href={home} aria-hidden="true" tabIndex={-1} className="contents">
        {/* eslint-disable-next-line @next/next/no-img-element -- a prerendered 32px asset with its own 1x and 2x files; next/image would add a request-time optimizer for nothing */}
        <img
          src="/logo/mark-64.png"
          srcSet="/logo/mark-64.png 1x, /logo/mark-128.png 2x"
          width={32}
          height={32}
          alt=""
          aria-hidden="true"
          decoding="async"
          className="mr-2 size-8 shrink-0 max-[359px]:hidden"
        />
      </Link>
      <Wordmark className="mr-auto font-script text-3xl leading-none text-gold min-[375px]:text-4xl">
        <Link href={home} className="rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">
          RizalAI
        </Link>
      </Wordmark>
      {children}
      <LanguagePicker className="ml-2" />
      {/* The theme button (plan 013): the header's right end from 1024px; below that the menu button follows it. */}
      <ThemeToggle className="sm:ml-1" />
      {end}
    </header>
  );
}
