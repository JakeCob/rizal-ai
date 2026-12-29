/**
 * Plan 013 (D40): the sun and moon button in the tree header at 1280, where
 * it sits at the header's right end and works.
 */
import { expect, test } from "@playwright/test";

test("the tree header at 1280 carries a working theme button at its right end", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "desktop viewport only");
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/chapters");
  const header = page.getByRole("heading", { name: "RizalAI" }).locator("xpath=..");
  const button = header.getByRole("button", { name: "Switch to dark mode" });
  await expect(button).toBeVisible();
  const h = await header.boundingBox();
  const b = await button.boundingBox();
  if (!h || !b) throw new Error("header parts missing");
  // The bar bleeds through the page's side padding (plan 016), so the right end is its content edge.
  const pad = await header.evaluate((el) => parseFloat(getComputedStyle(el).paddingRight));
  expect(Math.abs(b.x + b.width - (h.x + h.width - pad))).toBeLessThanOrEqual(1);
  await button.click();
  await expect(page.locator("html[data-theme=dark]")).toHaveCount(1);
  await expect(header.getByRole("button", { name: "Switch to light mode" })).toBeVisible();
});
