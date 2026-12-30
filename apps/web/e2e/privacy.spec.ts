/**
 * Plan 033 (plan 018, behavior 10): the privacy page on a phone.
 * - it is reached from the small print of the Contact page and of the
 *   front page's contact band
 * - it has one title and its eight parts, and nothing runs off the side of
 *   a 375px screen or a 320px one, in either language
 * - this build's chat gives sample answers, so the page says that what is
 *   typed does not leave the browser
 * - it ends in a link to Contact
 */
import { expect, test } from "@playwright/test";

test("is reached from the contact band's small print, and says what this build's chat does", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("region", { name: "Contact" }).getByRole("link", { name: "Privacy", exact: true })).toHaveAttribute("href", "/privacy");
  await page.goto("/contact");
  await page.getByRole("region", { name: "Contact" }).getByRole("link", { name: "Privacy", exact: true }).click();
  await expect(page).toHaveURL(/\/privacy$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Privacy");
  await expect(page.getByRole("heading", { level: 2 })).toHaveCount(8);
  const talk = page.getByRole("region", { name: "Talking with Piso" });
  await expect(talk).toContainText("What you type does not leave your browser.");
  await expect(talk).not.toContainText("OpenRouter");
  await page.getByRole("region", { name: "Questions, or leaving" }).getByRole("link", { name: "Contact" }).click();
  await expect(page).toHaveURL(/\/contact$/);
});

for (const lang of ["en", "tl"] as const) {
  for (const width of [375, 320]) {
    test(`${lang}: nothing runs off the side at ${width}px`, async ({ page }) => {
      await page.addInitScript((l) => localStorage.setItem("rizalai.lang", l), lang);
      await page.setViewportSize({ width, height: 667 });
      await page.goto("/privacy");
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Privacy");
      await expect(page.locator("html")).toHaveAttribute("lang", lang === "tl" ? /^(tl|fil)/ : "en");
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
      // The way here, on the Contact page, is a thumb tall and inside the screen.
      await page.goto("/contact");
      const link = page.getByRole("region").getByRole("link", { name: "Privacy", exact: true });
      const box = await link.boundingBox();
      expect(box && box.height >= 44 && box.x >= 0 && box.x + box.width <= width).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
    });
  }
}
