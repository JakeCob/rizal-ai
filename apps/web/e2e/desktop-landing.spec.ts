/**
 * The landing page on a PC (plan 017, the wide layout), against the mock API.
 * From 1280px wide:
 * - the navy header is a band across the whole window, not a box in a column
 * - the two novels sit side by side, with larger covers than on a phone
 * - the start link is on screen without scrolling, and nothing scrolls sideways
 * At 768px (tablet) the page stays one column inside the framed card.
 */
import { expect, test } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] } });

test("a PC shows the header across the window and the novels side by side", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "tablet", "desktop and wide viewports only");
  await page.goto("/");
  const viewport = page.viewportSize()!;

  const header = (await page.getByRole("banner").boundingBox())!;
  expect(header.x).toBeLessThanOrEqual(0.5);
  expect(header.width).toBeGreaterThanOrEqual(viewport.width - 20); // less a scrollbar at most

  const noli = (await page.getByRole("article", { name: "Noli Me Tángere" }).boundingBox())!;
  const fili = (await page.getByRole("article", { name: "El Filibusterismo" }).boundingBox())!;
  expect(Math.abs(noli.y - fili.y)).toBeLessThanOrEqual(1);
  expect(fili.x).toBeGreaterThanOrEqual(noli.x + noli.width);

  const cover = (await page.getByRole("img", { name: /El Filibusterismo/ }).boundingBox())!;
  expect(cover.width).toBeGreaterThanOrEqual(180);

  await expect(page.getByRole("link", { name: "Start reading" }).first()).toBeInViewport({ ratio: 1 });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test("a tablet keeps one column inside the card", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "tablet", "tablet viewport only");
  await page.goto("/");
  const noli = (await page.getByRole("article", { name: "Noli Me Tángere" }).boundingBox())!;
  const fili = (await page.getByRole("article", { name: "El Filibusterismo" }).boundingBox())!;
  expect(fili.y).toBeGreaterThanOrEqual(noli.y + noli.height);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
