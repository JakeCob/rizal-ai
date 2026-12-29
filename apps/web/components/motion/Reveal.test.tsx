/**
 * Behaviors (plan 017, the scroll transitions):
 * - a block below the fold waits hidden and is shown when it scrolls into view
 * - a block that leaves the screen waits again, so it slides in once more when
 *   the reader comes back to it, from above when they scroll up
 * - a block already on screen when the page opens is never hidden
 * - with reduced motion, or in a browser without IntersectionObserver, nothing
 *   is ever hidden
 * - a block starts as soon as any part of it is on screen, whatever its height (plan 022)
 * - on paper every block prints, waiting or not, and the frame's columns are plain blocks
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Reveal } from "./Reveal";

type Seen = (entries: { isIntersecting: boolean; target: Element }[]) => void;
let seen: Seen | null = null;
let asked: IntersectionObserverInit | undefined;

function stubObserver() {
  asked = undefined;
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(cb: Seen, options?: IntersectionObserverInit) {
        seen = cb;
        asked = options;
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
}

function stubMotion(reduce: boolean) {
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: reduce && q.includes("reduce"), media: q }));
}

function place(top: number) {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ top, bottom: top + 100, left: 0, right: 100, width: 100, height: 100, x: 0, y: top, toJSON: () => ({}) });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  seen = null;
});

describe("Reveal", () => {
  it("hides a block below the fold and shows it when it scrolls into view", () => {
    stubObserver();
    stubMotion(false);
    place(window.innerHeight + 500);
    render(<Reveal from="left">words</Reveal>);
    const block = screen.getByText("words");
    expect(block).toHaveAttribute("data-reveal", "pending");
    expect(block).toHaveAttribute("data-from", "left");
    act(() => seen!([{ isIntersecting: true, target: block }]));
    expect(block).toHaveAttribute("data-reveal", "shown");
  });

  it("waits again once it has left the screen, and knows which way it left", () => {
    stubObserver();
    stubMotion(false);
    place(window.innerHeight + 500);
    render(<Reveal>words</Reveal>);
    const block = screen.getByText("words");
    act(() => seen!([{ isIntersecting: true, target: block }]));
    expect(block).toHaveAttribute("data-reveal", "shown");
    // The reader scrolled past it: it is above the window now.
    place(-400);
    act(() => seen!([{ isIntersecting: false, target: block }]));
    expect(block).toHaveAttribute("data-reveal", "pending");
    expect(block).toHaveAttribute("data-side", "above");
    // They scroll back up to it.
    act(() => seen!([{ isIntersecting: true, target: block }]));
    expect(block).toHaveAttribute("data-reveal", "shown");
    // And on down past the other way.
    place(window.innerHeight + 50);
    act(() => seen!([{ isIntersecting: false, target: block }]));
    expect(block).toHaveAttribute("data-side", "below");
  });

  it("watches a block that was on screen at the start, so it too animates on the way back", () => {
    stubObserver();
    stubMotion(false);
    place(100);
    render(<Reveal>words</Reveal>);
    const block = screen.getByText("words");
    place(-400);
    act(() => seen!([{ isIntersecting: false, target: block }]));
    expect(block).toHaveAttribute("data-reveal", "pending");
  });

  it("never hides a block that is on screen when the page opens", () => {
    stubObserver();
    stubMotion(false);
    place(100);
    render(<Reveal>words</Reveal>);
    expect(screen.getByText("words")).not.toHaveAttribute("data-reveal");
  });

  it("hides nothing with reduced motion", () => {
    stubObserver();
    stubMotion(true);
    place(window.innerHeight + 500);
    render(<Reveal>words</Reveal>);
    expect(screen.getByText("words")).not.toHaveAttribute("data-reveal");
  });

  it("hides nothing in a browser without IntersectionObserver", () => {
    stubMotion(false);
    place(window.innerHeight + 500);
    render(<Reveal>words</Reveal>);
    expect(screen.getByText("words")).not.toHaveAttribute("data-reveal");
  });

  it("asks to be told as soon as any part of the block is on screen, whatever its height", () => {
    stubObserver();
    stubMotion(false);
    place(window.innerHeight + 500);
    render(<Reveal>words</Reveal>);
    // Not a share of the block's own height: 8 percent of a part of the life page 1400px tall was 112px of
    // empty band at the foot of a phone's screen, and a focused button in it could be on screen and not drawn.
    expect(asked).toEqual({ threshold: 0, rootMargin: "0px 0px -6% 0px" });
  });

  it("prints every block, waiting or not: on paper the stylesheet shows them all", () => {
    const css = readFileSync(path.join(__dirname, "../../app/globals.css"), "utf8");
    const print = css.match(/@media print \{\s*\[data-reveal\] \{([^}]*)\}/)?.[1] ?? "";
    expect(print).toMatch(/opacity:\s*1\s*!important/);
    expect(print).toMatch(/transform:\s*none\s*!important/);
    expect(print).toMatch(/transition:\s*none\s*!important/);
    // The page's frame is a column of flex boxes; split across sheets of paper, the foot band printed over the last lines.
    expect(css).toMatch(/@media print \{[^@]*\[data-app-column\],\s*\[data-layout\],\s*\[data-layout\] > main \{\s*display:\s*block\s*!important/);
    // Without this a browser that leaves backgrounds off the paper prints the navy bands' light text on white.
    expect(css).toMatch(/@media print \{[^@]*\.brand-bar \{[^}]*print-color-adjust:\s*exact/);
  });
});
