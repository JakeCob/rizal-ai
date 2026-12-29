/**
 * Plan 010 (D38): the tree at tablet and desktop widths. At 1280x800 a parts
 * nav, the contents in a main landmark and an "Up next" aside sit left to right;
 * at 768x1024 the nav and the contents show and the header has no stats.
 * The mock API keeps its state in memory, so after the lesson the spec goes
 * back to the tree by clicking a link, never by reloading.
 */
import { expect, test, type Page } from "@playwright/test";

const DESKTOP_OUT = "playwright-report/screens-desktop";
const TABLET_OUT = "playwright-report/screens-tablet";

async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

async function box(page: Page, selector: Parameters<Page["getByRole"]>) {
  const b = await page.getByRole(...selector).boundingBox();
  if (!b) throw new Error(`${selector[1]?.name} not visible`);
  return b;
}

async function playLesson(page: Page) {
  const bank = () => page.getByRole("group", { name: "Word bank" });
  const tap = async (tokens: string[]) => {
    for (const t of tokens) await bank().getByRole("button", { name: t, exact: true }).click();
  };
  const cont = () => page.getByRole("button", { name: "Continue" }).click();
  const check = () => page.getByRole("button", { name: "Check" }).click();
  await expect(page.getByText("May hapunan sa bahay ni Kapitan Tiago.")).toBeVisible();
  // The story's four lines, then the quiz from the screen that ends it (plan 019).
  for (let i = 0; i < 4; i++) await cont();
  await page.getByRole("button", { name: /Take the quiz/ }).click();
  await tap(["Marami", "ang", "bisita", "ngayong", "gabi"]);
  await check();
  await cont();
  await tap(["A", "young", "man", "arrived"]);
  await check();
  await cont();
  await tap(["Siya", "si", "Crisostomo", "Ibarra"]);
  await check();
  await cont();
  await page.getByRole("radio", { name: "At Capitan Tiago's house" }).click();
  await check();
  await cont();
  await tap(["Dumating", "ang", "isang", "binata"]);
  await check();
  await cont();
  await page.getByRole("radio", { name: "Kapitan Tiago", exact: true }).click();
  await check();
  await cont();
  await expect(page.getByRole("heading", { name: "Lesson complete" })).toBeVisible();
  await page.locator('[data-completion="saved"]').waitFor();
}

test("desktop: units nav, path and next-lesson aside, left to right", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "desktop viewport only");
  test.setTimeout(60_000);
  await page.goto("/chapters");

  // Crossing into xl (1280) never narrows the contents column, and the header row
  // carries the gold rule under the navy bar (2px, the --bar-gold token) at every width (plan 016).
  const headerRule = () =>
    page.getByRole("heading", { name: "RizalAI" }).evaluate((h) => {
      const probe = document.createElement("span");
      probe.style.color = "var(--bar-gold)";
      document.body.appendChild(probe);
      const gold = getComputedStyle(probe).color;
      probe.remove();
      const s = getComputedStyle(h.parentElement as Element);
      return `${s.borderBottomWidth} ${s.borderBottomColor === gold ? "gold" : s.borderBottomColor}`;
    });
  await page.setViewportSize({ width: 1279, height: 800 });
  await expect(page.getByRole("main")).toBeVisible();
  const mainAt1279 = (await box(page, ["main"])).width;
  expect(await headerRule()).toBe("2px gold");
  await page.setViewportSize({ width: 1280, height: 800 });
  const mainAt1280 = (await box(page, ["main"])).width;
  console.log(`main width: 1279 -> ${mainAt1279}px, 1280 -> ${mainAt1280}px`);
  expect(mainAt1280).toBeGreaterThanOrEqual(mainAt1279);
  expect(await headerRule()).toBe("2px gold");

  const nav = page.getByRole("navigation", { name: "Parts" });
  const main = page.getByRole("main");
  const aside = page.getByRole("complementary", { name: "Up next" });
  await expect(nav).toBeVisible();
  await expect(main).toBeVisible();
  await expect(aside).toBeVisible();
  // The aside holds the next lesson only: no progress box, no streak (owner, 2026-12-27).
  await expect(aside.getByRole("heading")).toHaveText(["Up next"]);
  await expect(page.getByText(/streak/i)).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Placeholder: the dinner.*current/ })).toBeVisible();

  // Left to right without overlap.
  const n = await box(page, ["navigation", { name: "Parts" }]);
  const m = await box(page, ["main"]);
  const a = await box(page, ["complementary", { name: "Up next" }]);
  expect(n.x + n.width).toBeLessThanOrEqual(m.x);
  expect(m.x + m.width).toBeLessThanOrEqual(a.x);

  await expect(page.getByLabel("Streak")).toHaveCount(0);

  // The nav's text lines up with the header's first ink (text, not boxes:
  // padding would hide an offset). Since plan 013 E that ink is the round
  // Rizal portrait before the wordmark.
  const textLeft = (el: Element) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return range.getBoundingClientRect().left;
  };
  const brand = (await page.locator("header img").first().boundingBox())!.x;
  const unitsLabel = await nav.getByText("Parts", { exact: true }).evaluate(textLeft);
  // The unit title's row starts with its badge (plan 013), so the badge's
  // left edge is the row's first ink.
  const unitBadge = (await nav.locator('[data-motif="unit-badge"]').first().boundingBox())!.x;
  expect(Math.abs(unitsLabel - brand)).toBeLessThanOrEqual(1);
  expect(Math.abs(unitBadge - brand)).toBeLessThanOrEqual(1);

  // The current unit is marked, and its progress bar has a visible track.
  await expect(nav.getByRole("link", { name: /Ibarra's return/ })).toHaveAttribute("aria-current", "true");
  const colors = await nav.evaluate((el) => ({
    track: getComputedStyle(el.querySelector('[data-slot="progress-track"]') as Element).backgroundColor,
    column: getComputedStyle(document.querySelector("[data-app-column]") as Element).backgroundColor,
  }));
  expect(colors.track).not.toBe(colors.column);

  // Rows are at least 44px tall and fill the contents column's width.
  const rows = main.locator("section ol > li").locator("a, button");
  for (const row of await rows.all()) expect((await row.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  // From lg the progress column holds the main button, so the bar is hidden.
  await expect(page.getByRole("link", { name: "Start reading" })).toBeHidden();

  // The nav links to the unit, and the card links to the active lesson.
  await expect(nav.getByRole("link", { name: /Ibarra's return/ })).toHaveAttribute("href", /#unit-/);
  const go = aside.getByRole("link", { name: "Go to lesson" });
  await expect(go).toHaveAttribute("href", "/lesson/0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d");
  await expect(aside).toContainText("Placeholder: the dinner at Capitan Tiago's");
  await expectNoHorizontalOverflow(page);
  await page.screenshot({ path: `${DESKTOP_OUT}/desktop-tree-011b.png`, animations: "disabled" });

  // Play the lesson from the card, then go back client-side.
  await go.click();
  await playLesson(page);
  await page.getByRole("link", { name: "Back to contents" }).click();
  await expect(page.getByRole("main").getByText("1 of 1 chapters read")).toBeVisible();
  await expect(page.getByRole("link", { name: /Placeholder: the dinner.*read$/ })).toBeVisible();
  await expect(aside).toContainText("All caught up");
  await expect(nav).toContainText("1 of 1 chapters read");
  await expectNoHorizontalOverflow(page);
});

test("tablet: units nav and path, the aside hidden, no header stats", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "tablet", "tablet viewport only");
  await page.goto("/chapters");
  await expect(page.getByRole("heading", { name: "RizalAI" })).toBeVisible();
  const nav = page.getByRole("navigation", { name: "Parts" });
  await expect(nav).toBeVisible();
  await expect(page.getByRole("main")).toBeVisible();
  await expect(page.getByRole("link", { name: /Placeholder: the dinner.*current/ })).toBeVisible();
  await expect(page.locator('aside[aria-label="Up next"]')).toHaveCount(1);
  await expect(page.getByRole("complementary", { name: "Up next" })).toBeHidden();
  await expect(page.getByLabel("Streak")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Start reading" })).toBeVisible();
  await expect(page.getByLabel("Hearts")).toHaveCount(0);
  // From md the stripe under the header clears the contents and the nav.
  const headerBottom = await page.getByRole("heading", { name: "RizalAI" }).locator("xpath=..").evaluate((h) => h.getBoundingClientRect().bottom);
  const bannerTop = await page.getByRole("heading", { name: "Noli Me Tangere" }).evaluate((b) => b.getBoundingClientRect().top);
  expect(bannerTop - headerBottom).toBeGreaterThanOrEqual(16);

  const n = await box(page, ["navigation", { name: "Parts" }]);
  const m = await box(page, ["main"]);
  expect(n.x + n.width).toBeLessThanOrEqual(m.x);
  await expectNoHorizontalOverflow(page);
  await page.screenshot({ path: `${TABLET_OUT}/tablet-tree-011.png`, animations: "disabled" });
});

test("desktop: a part chosen from the parts list comes to rest below the sticky bar, not under it", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "desktop viewport only");
  // A short window, so that even the mock tree's one part can be scrolled to the top of it.
  await page.setViewportSize({ width: 1280, height: 300 });
  await page.goto("/chapters");
  const parts = page.getByRole("navigation", { name: "Parts" });
  await parts.getByRole("link", { name: /Ibarra's return/ }).click();
  const heading = page.getByRole("heading", { level: 3, name: /Ibarra's return/ });
  // The scroll is smooth, so wait for it to end: 80px down, the 56px bar and 24px of air (xl:scroll-mt-20).
  await expect.poll(async () => Math.round((await heading.boundingBox())?.y ?? -1)).toBe(80);
  const bar = await box(page, ["banner"]);
  expect((await box(page, ["heading", { level: 3, name: /Ibarra's return/ }])).y).toBeGreaterThanOrEqual(bar.y + bar.height);
  // The side columns keep their own place under the bar (xl:top-22).
  expect(Math.round((await box(page, ["navigation", { name: "Parts" }])).y)).toBe(88);
});

test("desktop: a chapter row that takes the keyboard's focus comes to rest below the sticky bar", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "desktop viewport only");
  await page.setViewportSize({ width: 1280, height: 300 });
  await page.goto("/chapters");
  const row = page.getByRole("main").getByRole("link", { name: /Capitan Tiago/ });
  await row.waitFor();
  const bar = await box(page, ["banner"]);
  // Scroll to the page's end, which leaves the row under the bar, then come back to it as Shift+Tab does: the browser brings it in at the top edge.
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  expect((await row.boundingBox())!.y, "the row starts above the bar's foot").toBeLessThan(bar.y + bar.height);
  await row.focus();
  await expect.poll(async () => (await row.boundingBox())!.y).toBeGreaterThanOrEqual(bar.y + bar.height);
});
