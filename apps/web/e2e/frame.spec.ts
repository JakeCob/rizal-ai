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

test("on a short phone screen, a link that takes the keyboard's focus is not left behind the start bar", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 560 });
  await page.goto("/chapters");
  const feedback = page.getByRole("main").getByRole("link", { name: /Send feedback/ });
  await feedback.waitFor();
  // The chapters push the link down when they arrive: focus it only once the start button, which comes with them, is there.
  await page.getByRole("link", { name: "Start reading" }).waitFor();
  await feedback.focus();
  // The start button's bar sticks to the foot of the screen; what is focused has to end above the bar itself.
  const bar = page.getByRole("link", { name: "Start reading" }).locator("xpath=..");
  await expect
    .poll(async () => {
      const link = (await feedback.boundingBox())!;
      return (await bar.boundingBox())!.y - (link.y + link.height);
    })
    .toBeGreaterThanOrEqual(0);
});

test("a chapter row that takes the keyboard's focus under the start bar comes to rest above it", async ({ page }) => {
  // The mock book has one row, near the page's top. A screen this short puts the start bar over it,
  // which is where a real book's lower rows are on any phone.
  await page.setViewportSize({ width: 375, height: 340 });
  await page.goto("/chapters");
  const row = page.getByRole("main").locator("[data-status]").first();
  await row.waitFor();
  const bar = page.getByRole("link", { name: "Start reading" }).locator("xpath=..");
  const clear = async () => {
    const box = (await row.boundingBox())!;
    return (await bar.boundingBox())!.y - (box.y + box.height);
  };
  expect(await clear(), "the row starts under the bar").toBeLessThan(0);
  await row.focus();
  await expect.poll(clear).toBeGreaterThanOrEqual(0);
});
