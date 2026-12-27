"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

/**
 * A block that slides into place the first time it is scrolled to (plan 017).
 *
 * Frontend notes for a reader who knows Python better:
 * - The server sends the block visible, like any other. Only after the page
 *   has started in the browser does a block that is still below the screen get
 *   marked data-reveal="pending", which the stylesheet (app/globals.css) draws
 *   as transparent and a little out of place. So a browser without JavaScript,
 *   a search engine and a screen reader all get the whole page.
 * - IntersectionObserver is the browser's own "tell me when this comes on
 *   screen". When it fires, the mark becomes "shown" and the stylesheet's
 *   transition does the sliding. No animation library.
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
    // Already on screen when the page opened: leave it alone, so nothing blinks.
    if (el.getBoundingClientRect().top < window.innerHeight * 0.92) return;

    el.dataset.reveal = "pending";
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          el.dataset.reveal = "shown";
          observer.disconnect();
        }
      },
      // A sliver is enough on a short phone screen; the bottom margin starts it just before the block arrives.
      { threshold: 0.08, rootMargin: "0px 0px -6% 0px" },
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
