/**
 * The first deliverable, made executable: on a phone viewport, open the
 * contents page, start the current lesson, read the story straight through,
 * choose the quiz on the screen that ends it (plan 019: the quiz is optional),
 * play every exercise, reach the completion screen with the XP total and the
 * "In Rizal's voice" card, and see the chapter read on home afterwards. A
 * second case reads the story and goes back without the quiz: the chapter is
 * read all the same. Runs against the mock API (NEXT_PUBLIC_API_MODE=mock set
 * by playwright.config.ts).
 *
 * Also asserts the two non-functional requirements the app can already
 * prove: no horizontal scroll at 375px, and exercise transitions well under
 * the 200ms budget.
 */
import { expect, test, type Page } from "@playwright/test";

async function tapTokens(page: Page, tokens: string[]) {
  const bank = page.getByRole("group", { name: "Word bank" });
  for (const t of tokens) {
    await bank.getByRole("button", { name: t, exact: true }).click();
  }
}

test("plays the placeholder lesson end to end on a phone", async ({ page }) => {
  await page.goto("/chapters");
  await expect(page.getByRole("heading", { name: "RizalAI" })).toBeVisible();

  // No horizontal scroll at phone width.
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);

  // Contents: the current row opens its lesson; stubs are not rows.
  await expect(page.getByRole("main").getByText("0 of 1 chapters read")).toBeVisible();
  await expect(page.getByText("More is being written")).toBeVisible();
  await expect(page.getByText(/Chapter 2/)).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Start reading" })).toBeInViewport();
  await page.getByRole("link", { name: /Placeholder: the dinner.*current/ }).click();

  // Vignette, line by line, with a gloss on a vocabulary word.
  await expect(page.getByText("May hapunan sa bahay ni Kapitan Tiago.")).toBeVisible();
  await page.getByRole("button", { name: "hapunan", exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText("dinner");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();

  const cont = () => page.getByRole("button", { name: "Continue" }).click();
  const check = () => page.getByRole("button", { name: "Check" }).click();

  // The story plays straight through: three more lines, then the choice.
  await cont();
  await expect(page.getByText("Marami ang bisita ngayong gabi.")).toBeVisible();
  await cont();
  await expect(page.getByText("Dumating ang isang binata.")).toBeVisible();
  await cont();
  await expect(page.getByText("Siya si Crisostomo Ibarra.")).toBeVisible();
  await cont();
  await expect(page.getByRole("heading", { level: 1, name: "You have read this chapter." })).toBeVisible();
  await expect(page.getByText("The quiz is optional. You can come back to it any time.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Back to contents" })).toHaveAttribute("href", "/chapters");
  await page.getByRole("button", { name: "Take the quiz (6 questions)" }).click(); // ex1
  await tapTokens(page, ["Marami", "ang", "bisita", "ngayong", "gabi"]);

  // Transition timing: from tapping Check to the feedback sheet being visible.
  const t0 = Date.now();
  await check();
  await expect(page.getByRole("status")).toHaveAttribute("data-result", "correct");
  expect(Date.now() - t0).toBeLessThan(200);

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

  // Completion: server XP, no streak (owner, 2026-12-27), and the card with three layers and the toggle.
  await expect(page.getByRole("heading", { name: "Lesson complete" })).toBeVisible();
  await expect(page.getByText("60 XP")).toBeVisible();
  await page.locator('[data-completion="saved"]').waitFor();
  await expect(page.getByText(/streak/i)).toHaveCount(0);
  const card = page.getByRole("region", { name: "In Rizal's voice" });
  await expect(card).toContainText("Isang hapunan");
  await expect(card.locator("mark[data-passage-id]")).toHaveText("daba una cena");
  await page.getByRole("tab", { name: "English" }).click();
  await expect(card).toContainText("It was only a dinner");
  await page.getByRole("button", { name: /Spanish/ }).click();
  await expect(page.getByText(/daba una cena\.$/)).toBeVisible();

  // A feedback link sits at the end of a lesson and on home.
  await expect(page.getByRole("link", { name: /Send feedback/ })).toBeVisible();

  // Back on home the chapter is read, the header has no streak, and the end note shows.
  await page.getByRole("link", { name: "Back to contents" }).click();
  await expect(page.getByRole("main").getByText("1 of 1 chapters read")).toBeVisible();
  await expect(page.getByText("You have read every chapter so far.")).toBeVisible();
  await expect(page.getByRole("link", { name: /Send feedback/ })).toBeVisible();
  await expect(page.getByLabel("Total XP")).toHaveCount(0);
  await expect(page.getByLabel("Streak")).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Placeholder: the dinner.*read$/ })).toBeVisible();

  // Review opens from home, takes an answer, and has one fewer waiting afterwards.
  await expect(page.getByText("6 exercises are ready to review.")).toBeVisible();
  await page.getByRole("link", { name: "Practice now" }).click();
  await expect(page.getByText("Review 1 of 6")).toBeVisible();
  await tapTokens(page, ["Marami", "ang", "bisita", "ngayong", "gabi"]);
  await check();
  await expect(page.getByRole("status")).toHaveAttribute("data-result", "correct");
  await page.getByRole("link", { name: "Close practice" }).click();
  await expect(page.getByText("5 exercises are ready to review.")).toBeVisible();
});

test("a reader who skips the quiz still has the chapter read", async ({ page }) => {
  await page.goto("/chapters");
  await expect(page.getByRole("main").getByText("0 of 1 chapters read")).toBeVisible();
  await page.getByRole("link", { name: /Placeholder: the dinner.*current/ }).click();
  await expect(page.getByText("May hapunan sa bahay ni Kapitan Tiago.")).toBeVisible();
  for (let i = 0; i < 4; i++) await page.getByRole("button", { name: "Continue" }).click();

  // The end of the story: the chapter is read, and the quiz is a choice.
  await expect(page.getByRole("heading", { level: 1, name: "You have read this chapter." })).toBeVisible();
  await expect(page.getByRole("button", { name: "Take the quiz (6 questions)" })).toBeVisible();
  await expect(page.getByText("The quiz is optional. You can come back to it any time.")).toBeVisible();
  await page.locator('[data-read="saved"]').waitFor();

  // Back to the contents without the quiz: the chapter is read.
  const back = page.getByRole("link", { name: "Back to contents" });
  await expect(back).toHaveAttribute("href", "/chapters");
  await back.click();
  await expect(page).toHaveURL(/\/chapters$/);
  await expect(page.getByRole("main").getByText("1 of 1 chapters read")).toBeVisible();
  await expect(page.getByText("You have read every chapter so far.")).toBeVisible();
  await expect(page.getByRole("link", { name: /Placeholder: the dinner.*read$/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Placeholder: the dinner.*current/ })).toHaveCount(0);
});

test("a wrong answer shows the correct answer and costs nothing", async ({ page }) => {
  await page.goto("/lesson/0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d");
  for (let i = 0; i < 4; i++) await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: /Take the quiz/ }).click();
  await tapTokens(page, ["gabi"]);
  await page.getByRole("button", { name: "Check" }).click();
  const sheet = page.getByRole("status");
  await expect(sheet).toHaveAttribute("data-result", "wrong");
  await expect(sheet).toContainText("Marami ang bisita ngayong gabi");
  await expect(page.getByLabel("Hearts")).toHaveCount(0);
});
