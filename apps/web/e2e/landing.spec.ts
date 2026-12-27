/**
 * The landing page on a phone (plan 017), against the mock API.
 * - a first-time visitor sees it at the home address, with the start link on
 *   screen without scrolling and no sideways scroll at phone width
 * - one tap on start is the first line of the lesson
 * - after that the home address is the contents, and the landing page is still
 *   there at /about, reached from the link at the foot of the contents
 * - a returning learner never sees the landing page at home, not even for a
 *   moment before the app starts
 */
import { expect, test } from "@playwright/test";

const TITLE = "Learn Tagalog through the novels of José Rizal.";

test.describe("a first-time visitor", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("lands on the front door and is reading in one tap", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 2, name: TITLE })).toBeVisible();
    const start = page.getByRole("link", { name: "Start reading" }).first();
    await expect(start).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole("link", { name: "See all the chapters" })).toBeInViewport({ ratio: 1 });

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);

    // The books and the life are on the page, below.
    await expect(page.getByRole("article", { name: "Noli Me Tángere" }).getByRole("listitem")).toHaveCount(3);
    await expect(page.getByRole("article", { name: "El Filibusterismo" }).getByText("Coming later")).toBeVisible();
    await expect(page.getByRole("region", { name: "José Rizal, 1861 to 1896" }).getByRole("term")).toHaveCount(5);
    for (const img of await page.getByRole("img").all()) {
      await img.scrollIntoViewIfNeeded();
      expect(await img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0), await img.getAttribute("alt") ?? "").toBe(true);
    }

    await expect(start).toHaveAttribute("href", /\/lesson\//);
    await start.click();
    await expect(page).toHaveURL(/\/lesson\//);
    await expect(page.getByText("May hapunan sa bahay ni Kapitan Tiago.")).toBeVisible();

    // Past the landing page now: home is the contents.
    await page.goto("/");
    await expect(page.getByRole("main").getByText("0 of 1 chapters read")).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: TITLE })).toHaveCount(0);

    await page.getByRole("link", { name: "About RizalAI" }).click();
    await expect(page).toHaveURL(/\/about$/);
    await expect(page.getByRole("heading", { level: 2, name: TITLE })).toBeVisible();
  });

  test("can go to the contents instead", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "See all the chapters" }).click();
    await expect(page.getByRole("main").getByText("0 of 1 chapters read")).toBeVisible();
    await page.reload();
    await expect(page.getByRole("main").getByText("0 of 1 chapters read")).toBeVisible();
  });

  test("reads in Tagalog once it is picked", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Language: English" }).click();
    await page.getByRole("button", { name: "Tagalog", exact: true }).click();
    await expect(page.getByRole("heading", { level: 2, name: "Matuto ng Tagalog sa mga nobela ni José Rizal." })).toBeVisible();
    await expect(page.getByRole("link", { name: "Simulan ang pagbasa" }).first()).toBeVisible();
  });
});

test("a returning learner never sees the landing page at home", async ({ page }) => {
  // With JavaScript held back, the page is what the server sent plus the inline script in <head>.
  await page.route("**/_next/static/**/*.js", (route) => route.abort());
  await page.goto("/");
  await expect(page.locator('[data-landing="home"]')).toBeHidden();
});
