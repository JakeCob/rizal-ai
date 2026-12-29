/**
 * Plan 022, on a phone: the contents page has the same bar at the top and the
 * same band with the menu at the foot as the pages of the menu. Its start
 * button stays above that band.
 */
import { expect, test } from "@playwright/test";
import { bar, foot } from "./frame";

test("a phone shows the same bar and the same foot menu on the contents page as on the quiz page", async ({ page }) => {
  const quizBar = await bar(page, "/quiz");
  const quizFoot = await foot(page, "/quiz");
  const chaptersBar = await bar(page, "/chapters");
  const chaptersFoot = await foot(page, "/chapters");
  expect(chaptersBar).toEqual(quizBar);
  expect(chaptersFoot).toEqual(quizFoot);

  // The page's one main button is still there, above the band, and nothing is wider than the screen.
  const start = (await page.getByRole("link", { name: "Start reading" }).boundingBox())!;
  const band = (await page.getByRole("contentinfo").boundingBox())!;
  expect(start.y + start.height).toBeLessThanOrEqual(band.y + 1);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
