/**
 * The first deliverable, made executable: on a phone viewport, open the
 * path, start the unlocked lesson, play the vignette and every exercise,
 * reach the completion screen with the XP total and the "In Rizal's voice"
 * card, and see the XP and streak on the path afterwards. Runs against the
 * mock API (NEXT_PUBLIC_API_MODE=mock set by playwright.config.ts).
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
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "RizalAI" })).toBeVisible();

  // No horizontal scroll at phone width.
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);

  // Tree: active node opens a popover with Start; locked nodes are disabled.
  await expect(page.getByRole("button", { name: /Chapter 2.*locked/ })).toBeDisabled();
  await page.getByRole("button", { name: /Placeholder: the dinner.*active/ }).click();
  await expect(page.getByRole("dialog")).toContainText("60 XP");
  await page.getByRole("link", { name: "Start" }).click();

  // Vignette, line by line, with a gloss on a vocabulary word.
  await expect(page.getByText("May hapunan sa bahay ni Kapitan Tiago.")).toBeVisible();
  await page.getByRole("button", { name: "hapunan", exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText("dinner");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();

  const cont = () => page.getByRole("button", { name: "Continue" }).click();
  const check = () => page.getByRole("button", { name: "Check" }).click();

  await cont();
  await cont(); // ex1
  await tapTokens(page, ["Marami", "ang", "bisita", "ngayong", "gabi"]);

  // Transition timing: from tapping Check to the feedback sheet being visible.
  const t0 = Date.now();
  await check();
  await expect(page.getByRole("status")).toHaveAttribute("data-result", "correct");
  expect(Date.now() - t0).toBeLessThan(200);

  await cont();
  await cont();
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

  // Completion: server XP, streak, and the card with three layers and the toggle.
  await expect(page.getByRole("heading", { name: "Lesson complete" })).toBeVisible();
  await expect(page.getByText("60 XP")).toBeVisible();
  await expect(page.getByText(/1 day streak/)).toBeVisible();
  const card = page.getByRole("region", { name: "In Rizal's voice" });
  await expect(card).toContainText("Isang hapunan");
  await expect(card.locator("mark[data-passage-id]")).toHaveText("daba una cena");
  await page.getByRole("tab", { name: "English" }).click();
  await expect(card).toContainText("It was only a dinner");
  await page.getByRole("button", { name: /Spanish/ }).click();
  await expect(page.getByText(/daba una cena\.$/)).toBeVisible();

  // Back on the path the lesson is done and the header shows the XP and streak.
  await page.getByRole("link", { name: "Back to the path" }).click();
  await expect(page.getByLabel("Total XP")).toHaveText(/60/);
  await expect(page.getByLabel("Streak")).toHaveText(/1/);
  await expect(page.getByRole("button", { name: /Placeholder: the dinner.*done/ })).toBeVisible();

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

test("a wrong answer shows the correct answer and costs nothing", async ({ page }) => {
  await page.goto("/lesson/0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await tapTokens(page, ["gabi"]);
  await page.getByRole("button", { name: "Check" }).click();
  const sheet = page.getByRole("status");
  await expect(sheet).toHaveAttribute("data-result", "wrong");
  await expect(sheet).toContainText("Marami ang bisita ngayong gabi");
  await expect(page.getByLabel("Hearts")).toHaveCount(0);
});
