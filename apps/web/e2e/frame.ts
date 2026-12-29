/**
 * Measures the frame every page shares (plan 022): the navy bar at the top
 * and the band with the menu at the foot. Used by frame.spec.ts on a phone and
 * desktop-frame.spec.ts on the wider viewports, which each compare the
 * contents page with a page of the menu.
 */
import { expect, type Page } from "@playwright/test";

type Box = { x: number; y: number; width: number; height: number };
const round = (b: Box | null) => b && { x: Math.round(b.x), y: Math.round(b.y), width: Math.round(b.width), height: Math.round(b.height) };

/** Where the bar, its wordmark and its last button (the theme button) are, and whether the bar stays at the top. */
export async function bar(page: Page, path: string) {
  await page.goto(path);
  const header = page.getByRole("banner");
  await expect(header).toBeVisible();
  return {
    header: round(await header.boundingBox()),
    wordmark: round(await header.getByRole("link", { name: "RizalAI" }).boundingBox()),
    theme: round(await header.getByRole("button").last().boundingBox()),
    position: await header.evaluate((el) => getComputedStyle(el).position),
  };
}

/**
 * The band at the foot: the page's own footer (not a part of its main
 * content), how wide it is, its color and top line, and how far its bottom
 * edge is from the bottom of the frame around the page (0, or the frame's 1px
 * border on a tablet).
 */
export async function foot(page: Page, path: string) {
  await page.goto(path);
  const footer = page.getByRole("contentinfo");
  await expect(footer).toBeVisible();
  await expect(footer.getByRole("navigation", { name: "Site menu" }).getByRole("link")).toHaveCount(6);
  return footer.evaluate((el) => {
    const b = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    const frame = document.querySelector("[data-app-column]")!.getBoundingClientRect();
    return {
      x: Math.round(b.x),
      width: Math.round(b.width),
      height: Math.round(b.height),
      background: s.backgroundColor,
      topLine: s.borderTopWidth,
      gapBelow: Math.round(frame.bottom - b.bottom),
      insideMain: el.closest("main") !== null,
    };
  });
}
