/**
 * Rizal's full story at 1280px (plan 022), where the navy bar stays at the top
 * of the window. Each entry of "On this page" brings its part to rest under
 * the bar, never behind it, and the part is drawn: a part that never slid in
 * is still "in the viewport", only transparent.
 */
import { expect, test } from "@playwright/test";

const PARTS = ["Family", "Schooling", "Travels", "Loves", "Writings", "Dapitan and the last days"];

test("desktop: each entry of the list brings its part to rest under the sticky bar, drawn", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "desktop viewport only");
  await page.goto("/life");
  const bar = page.getByRole("banner");
  const jump = page.getByRole("navigation", { name: "On this page" });
  for (const part of PARTS) {
    await jump.getByRole("link", { name: part, exact: true }).click();
    const band = page.getByRole("region", { name: part, exact: true });
    const title = band.getByRole("heading", { level: 2, name: part, exact: true });
    await expect(title).toBeInViewport();
    await expect(title.locator("xpath=ancestor::*[@data-from][1]")).toHaveCSS("opacity", "1");
    // The band's own top edge is what scroll-mt-14 holds at the bar's foot. The title alone would not show a
    // missing margin: the band's padding keeps it clear of the bar either way.
    const foot = await bar.evaluate((el) => el.getBoundingClientRect().bottom);
    const top = await band.evaluate((el) => el.getBoundingClientRect().top);
    expect(top, part).toBeGreaterThanOrEqual(foot - 1);
    await page.evaluate(() => window.scrollTo(0, 0));
  }
});
