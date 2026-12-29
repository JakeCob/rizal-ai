/**
 * The quiz page on a phone (plan 021), against the mock API.
 * - before the chapter is read, its row sends the reader to the story first
 * - once it is read, the row opens the quiz itself: the first question, with
 *   no story and no choice screen in between
 * - the quiz played from there ends on "Lesson complete", saved as usual,
 *   and both its X and its last link lead back to the quiz page
 *
 * The mock API keeps its state in the page's memory, so every step moves by
 * links, never by a fresh load.
 */
import { expect, test, type Page } from "@playwright/test";

async function tapTokens(page: Page, tokens: string[]) {
  const bank = page.getByRole("group", { name: "Word bank" });
  for (const t of tokens) {
    await bank.getByRole("button", { name: t, exact: true }).click();
  }
}

test("a reader who has read the chapter takes its quiz from the quiz page", async ({ page }) => {
  await page.goto("/quiz");
  await expect(page.getByRole("heading", { level: 1, name: "Quizzes" })).toBeVisible();
  const row = page.getByRole("listitem").filter({ hasText: "Placeholder: the dinner at Capitan Tiago's" });
  await expect(page.getByRole("listitem")).toHaveCount(1); // stubs are not listed
  await expect(row.getByRole("link", { name: /Take the quiz/ })).toHaveCount(0);

  // Not read yet: the story first.
  await row.getByRole("link", { name: /Read this chapter first/ }).click();
  await expect(page.getByText("May hapunan sa bahay ni Kapitan Tiago.")).toBeVisible();
  for (let i = 0; i < 4; i++) await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "You have read this chapter." })).toBeVisible();
  await page.locator('[data-read="saved"]').waitFor();

  // Back to the contents without the quiz, then to the quiz page by the menu at the foot.
  await page.getByRole("link", { name: "Back to contents" }).click();
  await expect(page).toHaveURL(/\/chapters$/);
  await page.getByRole("navigation", { name: "Site menu" }).getByRole("link", { name: "Quiz" }).click();
  await expect(page).toHaveURL(/\/quiz$/);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);

  // Read: the row opens the quiz itself.
  await expect(row.getByRole("link", { name: /Read this chapter first/ })).toHaveCount(0);
  await row.getByRole("link", { name: /Take the quiz/ }).click();
  await expect(page).toHaveURL(/\/lesson\/[^/?]+\?quiz=1$/);
  await expect(page.getByRole("group", { name: "Word bank" })).toBeVisible();
  await expect(page.getByText("May hapunan sa bahay ni Kapitan Tiago.")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "You have read this chapter." })).toHaveCount(0);
  // Opened from the quiz page, so it closes there.
  await expect(page.getByRole("link", { name: "Close lesson" })).toHaveAttribute("href", "/quiz");

  const cont = () => page.getByRole("button", { name: "Continue" }).click();
  const check = () => page.getByRole("button", { name: "Check" }).click();
  await tapTokens(page, ["Marami", "ang", "bisita", "ngayong", "gabi"]); // ex1
  await check();
  await expect(page.getByRole("status")).toHaveAttribute("data-result", "correct");
  await cont(); // ex2
  await tapTokens(page, ["A", "young", "man", "arrived"]);
  await check();
  await cont(); // ex3
  await tapTokens(page, ["Siya", "si", "Crisostomo", "Ibarra"]);
  await check();
  await cont(); // ex4
  await page.getByRole("radio", { name: "At Capitan Tiago's house" }).click();
  await check();
  await cont(); // ex5
  await tapTokens(page, ["Dumating", "ang", "isang", "binata"]);
  await check();
  await cont(); // ex6
  await page.getByRole("radio", { name: "Kapitan Tiago", exact: true }).click();
  await check();
  await cont();

  await expect(page.getByRole("heading", { name: "Lesson complete" })).toBeVisible();
  await expect(page.getByText("60 XP")).toBeVisible();
  await page.locator('[data-completion="saved"]').waitFor();

  // And it ends there.
  await expect(page.getByRole("link", { name: "Back to contents" })).toHaveCount(0);
  await page.getByRole("link", { name: "Back to quizzes" }).click();
  await expect(page).toHaveURL(/\/quiz$/);
  await expect(row.getByRole("link", { name: /Take the quiz/ })).toBeVisible();
});
