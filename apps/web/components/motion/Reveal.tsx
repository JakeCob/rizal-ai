"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

/**
 * A block that slides into place each time it is scrolled to, down or up (plan 017).
 *
 * Frontend notes for a reader who knows Python better:
 * - The server sends the block visible, like any other. Only after the page
 *   has started in the browser does a block that is still below the screen get
 *   marked data-reveal="pending", which the stylesheet (app/globals.css) draws
 *   as transparent and a little out of place. So a browser without JavaScript,
 *   a search engine and a screen reader all get the whole page.
 * - IntersectionObserver is the browser's own "tell me when this comes on
 *   screen, and when it leaves". On the way in the mark becomes "shown" and the
 *   stylesheet's transition does the sliding; on the way out it becomes
 *   "pending" again, with data-side saying whether the block went off the top
 *   or the bottom. No animation library.
 * - A reader who asked their device for reduced motion, and a browser without
 *   the observer, get no mark at all: nothing hides and nothing moves.
 */
export function Reveal({
  from = "up",
  className,
  children,
}: {
  /** The side the block comes from. */
  from?: "up" | "left" | "right";
  className?: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver !== "function") return;
    if (typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Still below the screen when the page opened: it waits. A block already on screen is left alone, so nothing blinks.
    if (el.getBoundingClientRect().top >= window.innerHeight * 0.92) {
      el.dataset.reveal = "pending";
      el.dataset.side = "below";
    }
    // The observer stays for the life of the page: a block that leaves the screen waits again, on the side it left
    // by, so it slides in once more when the reader scrolls back to it, in either direction.
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            el.dataset.reveal = "shown";
          } else {
            el.dataset.side = el.getBoundingClientRect().top < 0 ? "above" : "below";
            el.dataset.reveal = "pending";
          }
        }
      },
      // Any part of the block is enough, whatever its height: a share of a tall block's own height left an empty
      // band on a phone, and a focused button in it on screen and not drawn. The bottom margin starts it just
      // before the block arrives.
      { threshold: 0, rootMargin: "0px 0px -6% 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} data-from={from} className={cn(className)}>
      {children}
    </div>
  );
}
