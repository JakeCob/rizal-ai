/**
 * Plan 022: the navy bar is the same bar on every page. Going from a page of
 * the menu to the contents must not move the logo, the menu or the buttons.
 * Checked at the tablet, desktop and wide viewports, where the two used to
 * differ (the contents page drew its own bar inside its own gutters).
 */
import { expect, test, type Page } from "@playwright/test";

async function bar(page: Page, path: string) {
  await page.goto(path);
  const header = page.getByRole("banner");
  await expect(header).toBeVisible();
  const round = (b: { x: number; y: number; width: number; height: number } | null) => b && { x: Math.round(b.x), y: Math.round(b.y), width: Math.round(b.width), height: Math.round(b.height) };
  return {
    header: round(await header.boundingBox()),
    wordmark: round(await header.getByRole("link", { name: "RizalAI" }).boundingBox()),
    theme: round(await header.getByRole("button").last().boundingBox()),
    position: await header.evaluate((el) => getComputedStyle(el).position),
  };
}

test("the bar on the contents page is where it is on the other pages", async ({ page }) => {
  const works = await bar(page, "/works");
  const chapters = await bar(page, "/chapters");
  expect(chapters).toEqual(works);
});
