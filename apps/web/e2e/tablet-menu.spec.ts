/**
 * Plan 025, behaviors 1 and 2: the bar has the menu button below 1024px and
 * the top menu from 1024px, never both and never neither. Runs on the tablet
 * (768px), desktop (1280px) and wide (1920px) projects; the last test moves
 * one window across the line itself.
 */
import { expect, test } from "@playwright/test";
import { BAR_PAGES, menuButton, menuList } from "./menu";

test("the bar has the menu button below 1024px and the top menu from 1024px", async ({ page }) => {
  const narrow = page.viewportSize()!.width < 1024;
  for (const path of BAR_PAGES) {
    await page.goto(path);
    const top = page.getByRole("banner").getByRole("navigation", { name: "Pages of the site" });
    if (narrow) {
      await expect(top, path).toHaveCount(0);
      await expect(menuButton(page), path).toBeVisible();
      // The last thing in the bar, at the right end of the card's bar.
      await expect(page.getByRole("banner").getByRole("button").last(), path).toHaveAccessibleName("Menu");
    } else {
      await expect(top.getByRole("link"), path).toHaveCount(5);
      await expect(menuButton(page), path).toHaveCount(0);
      await expect(page.getByRole("banner").getByRole("button").last(), path).not.toHaveAccessibleName("Menu");
    }
  }
});

test("at 768px the list opens inside the card and an entry goes to its page", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "tablet", "tablet viewport only");
  await page.goto("/quiz");
  await menuButton(page).click();
  const list = menuList(page);
  await expect(list.getByRole("link")).toHaveCount(6);
  const column = (await page.locator("[data-app-column]").boundingBox())!;
  const box = (await list.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(column.x);
  expect(box.x + box.width).toBeLessThanOrEqual(column.x + column.width);
  await list.getByRole("link", { name: "Contact" }).click();
  await expect(page).toHaveURL(/\/contact$/);
  await expect(menuList(page)).toHaveCount(0);
});

test("the line is at 1024px: the button at 1023px, the top menu at 1024px", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "one window is enough");
  await page.setViewportSize({ width: 1023, height: 800 });
  await page.goto("/works");
  await expect(menuButton(page)).toBeVisible();
  await expect(page.getByRole("banner").getByRole("navigation")).toHaveCount(0);
  await page.setViewportSize({ width: 1024, height: 800 });
  await expect(menuButton(page)).toHaveCount(0);
  await expect(page.getByRole("banner").getByRole("navigation", { name: "Pages of the site" }).getByRole("link")).toHaveCount(5);
});
