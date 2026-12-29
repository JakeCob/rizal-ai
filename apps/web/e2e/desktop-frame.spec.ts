/**
 * Plan 022: the frame is the same on every page. Going from a page of the
 * menu to the contents must not move the logo, the menu or the buttons, and
 * the menu at the foot is the same band in the same place. Checked at the
 * tablet, desktop and wide viewports, where the two used to differ (the
 * contents page drew its own bar inside its own gutters, and kept the foot
 * menu inside its middle column).
 */
import { expect, test } from "@playwright/test";
import { bar, foot } from "./frame";

test("the bar on the contents page is where it is on the other pages", async ({ page }) => {
  const works = await bar(page, "/works");
  const chapters = await bar(page, "/chapters");
  expect(chapters).toEqual(works);
});

test("the menu at the foot of the contents page is the same band as on the other pages", async ({ page }) => {
  const works = await foot(page, "/works");
  const chapters = await foot(page, "/chapters");
  expect(chapters).toEqual(works);
  expect(chapters.insideMain).toBe(false);
});
