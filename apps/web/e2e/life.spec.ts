/**
 * Rizal's full story on a phone (plan 022), against the mock API.
 * - the front page's Rizal band is titled with his full name and its button opens /life
 * - /life has one h1, the same name, and a list of its parts; each entry
 *   brings that part's title onto the screen
 * - nothing is wider than the screen, and every link in the story is a thumb's height
 * - the story ends in the start link, which opens the first chapter
 */
import { expect, test } from "@playwright/test";

const NAME = "Meet José Protacio Rizal Mercado y Alonso Realonda";
const PARTS = ["Family", "Schooling", "Travels", "Loves", "Writings", "Dapitan and the last days"];

test("the front page's Rizal band opens his full story, part by part", async ({ page }) => {
  await page.goto("/");
  const band = page.getByRole("region", { name: NAME });
  await expect(band.getByRole("heading", { level: 2, name: NAME })).toBeVisible();
  await band.getByRole("link", { name: "Read his full story" }).click();
  await expect(page).toHaveURL(/\/life$/);

  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 1, name: NAME })).toBeVisible();

  const jump = page.getByRole("navigation", { name: "On this page" });
  await expect(jump.getByRole("link")).toHaveText(PARTS);
  for (const part of PARTS) {
    await jump.getByRole("link", { name: part, exact: true }).click();
    await expect(page.getByRole("heading", { level: 2, name: part, exact: true })).toBeInViewport();
  }

  for (const link of await page.getByRole("main").getByRole("link").all()) {
    const box = (await link.boundingBox())!;
    expect(box.height, (await link.textContent()) ?? "").toBeGreaterThanOrEqual(44);
  }
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);

  await page.getByRole("link", { name: "Start reading" }).click();
  await expect(page).toHaveURL(/\/lesson\//);
});

test("the story is in Tagalog for a reader who chose it", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("rizalai.lang", "tl"));
  await page.goto("/life");
  await expect(page.getByRole("heading", { level: 1, name: "Kilalanin si José Protacio Rizal Mercado y Alonso Realonda" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Sa pahinang ito" }).getByRole("link")).toHaveText(["Pamilya", "Pag-aaral", "Paglalakbay", "Mga pag-ibig", "Mga akda", "Dapitan at ang mga huling araw"]);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
