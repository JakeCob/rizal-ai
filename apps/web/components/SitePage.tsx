"use client";

import { useEffect } from "react";
import { BrandHeader } from "@/components/BrandHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteMenu } from "@/components/SiteMenu";
import { SiteNav } from "@/components/SiteNav";
import { TalkSpot } from "@/components/talk/TalkSpot";
import { stop } from "@/lib/audio/player";
import { cn } from "@/lib/utils";

/**
 * The navy bar as every page has it: the logo, the menu, the language picker
 * and the theme button, in the same place on each page (plan 022), and below
 * 1024px, where the menu does not fit, a button that opens it (plan 025). The root
 * around it must cross the body's gutters from 1280px (xl:-mx-6), as SitePage
 * and the contents page do.
 */
export function SiteHeader({ home = "/", wordmark = "p" }: { home?: string; wordmark?: "h1" | "p" }) {
  return (
    <BrandHeader
      wordmark={wordmark}
      home={home}
      className="px-4 md:rounded-t-3xl md:px-10 xl:sticky xl:top-0 xl:z-30 xl:rounded-none xl:px-[max(2.5rem,calc((100%-72rem)/2))]"
      end={<SiteMenu className="sm:ml-1" />}
    >
      <SiteNav />
    </BrandHeader>
  );
}

/**
 * The menu at the foot, as every page has it (plan 022): a band on the desk
 * color across the page, closing the card's rounded foot from 768px. It goes
 * after the page's main content, never inside it, so it is the page's footer
 * for a screen reader too. mt-auto keeps it at the foot of the frame when the
 * content above is short and does not stretch (the contents page's columns).
 */
export function SiteFoot() {
  return <SiteFooter className="mt-auto border-t border-border bg-desk px-4 py-3 md:rounded-b-3xl md:px-10 xl:rounded-none" />;
}

/**
 * The frame every page of the menu shares with the front page (plan 021): the
 * navy header with the menu, the page's own bands in <main>, and the menu
 * again at the foot.
 *
 * Frontend notes for a reader who knows Python better:
 * - data-layout="wide" asks the layout frame (app/layout.tsx) for the wider
 *   width, as the contents page does: a wider card from 768px and the whole
 *   window from 1280px. There the body still has 1.5rem gutters; xl:-mx-6
 *   crosses them, so the header and every band run from edge to edge.
 * - The wordmark is a paragraph here: each page's h1 is its own title. From
 *   1280px the bar stays at the top of the window while the page scrolls, and
 *   its padding is the gap beside the 72rem column, so the logo and the
 *   buttons line up with every band's column.
 * - Anything else passed in (an id, a data attribute) lands on the root, which
 *   is how the front page keeps its id="top".
 * - TalkSpot is the place of the chat's round button (plan 023): after the
 *   page's content and before the foot menu, so the keyboard reaches it there
 *   and it comes to rest above the menu at the page's end. It is nothing at
 *   all until the chat is switched on in this browser (lib/talk/switch.ts).
 */
export function SitePage({
  home = "/",
  talk = true,
  className,
  children,
  ...root
}: {
  /** Where the logo goes: "/" from a page, "#top" on the front page itself. */
  home?: string;
  /** False on the Talk page: the chat is in the page there, so it has no round button. */
  talk?: boolean;
} & React.ComponentProps<"div">) {
  // A clip still talking would follow the visitor to the next page.
  useEffect(() => stop, []);

  return (
    <div data-layout="wide" className={cn("flex flex-1 flex-col xl:-mx-6", className)} {...root}>
      <SiteHeader home={home} />
      {/* overflow-x-clip: a block waiting to slide in from the side must not add a sideways scroll. */}
      <main className="flex flex-1 flex-col overflow-x-clip">{children}</main>
      {talk && <TalkSpot />}
      <SiteFoot />
    </div>
  );
}
