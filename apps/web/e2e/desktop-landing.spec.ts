/**
 * The landing page on a PC (plan 017, the wide layout), against the mock API.
 * From 1280px wide:
 * - the navy header is a band across the whole window, not a box in a column
 * - the two novels sit side by side, with larger covers than on a phone
 * - the start link is on screen without scrolling, and nothing scrolls sideways
 * - the header has a menu (Works, Life, Talk, Quiz, Contact); each entry opens
 *   a page of its own and is marked as the current page there (plan 021)
 * At 768px (tablet) the page stays one column inside the framed card.
 */
import { expect, test } from "@playwright/test";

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

test("each entry of the menu in the header opens its own page and marks itself current", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "tablet", "desktop and wide viewports only");
  await page.goto("/");
  const menu = page.getByRole("navigation", { name: "Pages of the site" });
  await expect(menu.getByRole("link")).toHaveText(["Works", "Life", "Talk", "Quiz", "Contact"]);
  // On the front page no entry is the current one.
  await expect(menu.locator("[aria-current]")).toHaveCount(0);

  const pages = [
    ["Works", "/works", "The novels"],
    ["Life", "/life", "Meet José Protacio Rizal Mercado y Alonso Realonda"],
    ["Talk", "/talk", "Talk to Rizal"],
    ["Quiz", "/quiz", "Quizzes"],
    ["Contact", "/contact", "Contact"],
  ] as const;
  for (const [entry, path, title] of pages) {
    await menu.getByRole("link", { name: entry }).click();
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    // One h1, the page's title, and it is on screen: a page, not a place far down another.
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeInViewport({ ratio: 1 });
    await expect(menu.locator('[aria-current="page"]')).toHaveText([entry]);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});

test("sections below the fold slide in as they are scrolled to", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "desktop viewport only");
  await page.goto("/");
  const life = page.getByRole("region", { name: "Meet José Protacio Rizal Mercado y Alonso Realonda" });
  const reveal = life.locator("[data-from]").first();
  await expect(reveal).toHaveAttribute("data-reveal", "pending");
  await expect(reveal).toHaveCSS("opacity", "0");
  await life.scrollIntoViewIfNeeded();
  await expect(reveal).toHaveAttribute("data-reveal", "shown");
  await expect(reveal).toHaveCSS("opacity", "1");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);

  // Scrolling back up animates too: a section left behind waits again and slides in on the way back.
  const novels = page.getByRole("article", { name: "Noli Me Tángere" }).locator("xpath=ancestor::*[@data-from][1]");
  await page.getByRole("region", { name: "Contact" }).scrollIntoViewIfNeeded();
  await expect(novels).toHaveAttribute("data-reveal", "pending");
  await expect(novels).toHaveAttribute("data-side", "above");
  await page.getByRole("article", { name: "Noli Me Tángere" }).scrollIntoViewIfNeeded();
  await expect(novels).toHaveAttribute("data-reveal", "shown");
});

test("with reduced motion nothing is hidden and nothing slides", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "desktop viewport only");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "The novels" })).toBeVisible();
  await expect(page.locator('[data-reveal="pending"]')).toHaveCount(0);
});

test("the logo on the contents page goes back to the front page, and the menu is there too", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "desktop viewport only");
  await page.goto("/");
  await page.getByRole("link", { name: "See all the chapters" }).click();
  await expect(page).toHaveURL(/\/chapters$/);
  const menu = page.getByRole("navigation", { name: "Pages of the site" });
  await expect(menu.getByRole("link")).toHaveText(["Works", "Life", "Talk", "Quiz", "Contact"]);
  // Quiz is a page of its own now, not the contents.
  await expect(menu.getByRole("link", { name: "Quiz" })).toHaveAttribute("href", "/quiz");
  await page.getByRole("link", { name: "RizalAI", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { level: 1, name: "Meet the national hero of the Philippines, José Rizal." })).toBeVisible();
});

test("the sections are bands across the window, each with its own background", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "tablet", "desktop and wide viewports only");
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "light" });
  await page.goto("/");
  const width = page.viewportSize()!.width;
  const bands = page.locator("main > section");
  await expect(bands).toHaveCount(5);
  const colors: string[] = [];
  for (const band of await bands.all()) {
    const box = (await band.boundingBox())!;
    expect(box.x).toBeLessThanOrEqual(0.5);
    expect(box.width).toBeGreaterThanOrEqual(width - 20);
    colors.push(await band.evaluate((el) => getComputedStyle(el).backgroundColor));
  }
  // No two neighbours share a background.
  for (let i = 1; i < colors.length; i++) expect(colors[i], `band ${i}`).not.toBe(colors[i - 1]);
  // The title fills its band's column: its left edge is the column's, not the middle of the window.
  const title = (await page.getByRole("heading", { level: 1 }).boundingBox())!;
  const logo = (await page.locator("header img").first().boundingBox())!;
  expect(Math.abs(title.x - logo.x)).toBeLessThanOrEqual(2);
});
