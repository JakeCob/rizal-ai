/**
 * Plan 024: what the browser's tab says. Each page of the menu and the
 * contents page name themselves and then the site; the front page, a lesson
 * and practice keep the site's name alone. The title follows a move through
 * the menu without a reload, and Back.
 */
import { expect, test } from "@playwright/test";

const LESSON = "/lesson/0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";

const TITLES = [
  ["/", "RizalAI"],
  ["/chapters", "Noli Me Tángere | RizalAI"],
  ["/works", "Works | RizalAI"],
  ["/life", "José Rizal, 1861 to 1896 | RizalAI"],
  ["/talk", "Talk to Piso | RizalAI"],
  ["/quiz", "Quizzes | RizalAI"],
  ["/contact", "Contact | RizalAI"],
  ["/privacy", "Privacy | RizalAI"],
  [LESSON, "RizalAI"],
  ["/practice", "RizalAI"],
] as const;

test("each page names itself in the tab", async ({ page }) => {
  for (const [path, title] of TITLES) {
    await page.goto(path);
    await expect(page, path).toHaveTitle(title);
  }
});

test("the title follows a move through the menu, and Back", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("contentinfo").getByRole("link", { name: "Works", exact: true }).click();
  await expect(page).toHaveURL(/\/works$/);
  await expect(page).toHaveTitle("Works | RizalAI");
  await page.getByRole("contentinfo").getByRole("link", { name: "Life", exact: true }).click();
  await expect(page).toHaveTitle("José Rizal, 1861 to 1896 | RizalAI");
  await page.goBack();
  await expect(page).toHaveTitle("Works | RizalAI");
  await page.goBack();
  await expect(page).toHaveTitle("RizalAI");
});
