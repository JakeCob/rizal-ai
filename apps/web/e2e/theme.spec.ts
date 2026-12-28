/**
 * Plan 013 (D40): the sun and moon button, on the iPhone project.
 * - With the system light, the button offers dark; a tap sets
 *   html[data-theme=dark], changes the page color and flips the label.
 * - A reload keeps dark, and data-theme is already "dark" at
 *   DOMContentLoaded (the inline script ran before the first paint).
 * - Another tap stores light.
 * - With the system dark and nothing stored, dark applies and the button
 *   offers light.
 */
import { expect, test } from "@playwright/test";

const bodyColor = (page: import("@playwright/test").Page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor);

test("the button switches the scheme, remembers it, and paints dark before first paint", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/chapters");
  const toDark = page.getByRole("button", { name: "Switch to dark mode" });
  await expect(toDark).toBeVisible();
  const lightBody = await bodyColor(page);

  await toDark.click();
  await expect(page.locator("html[data-theme=dark]")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Switch to light mode" })).toBeVisible();
  expect(await bodyColor(page)).not.toBe(lightBody);
  expect(await page.evaluate(() => localStorage.getItem("rizalai.theme"))).toBe("dark");
  const darkMeta = await page.evaluate(() => document.documentElement.getAttribute("data-theme-color-dark"));
  expect(await page.locator('meta[name="theme-color"]').evaluateAll((ms) => ms.map((m) => m.getAttribute("content")))).toEqual([darkMeta, darkMeta]);

  // A reload: dark is already on <html> when the DOM is parsed, before any paint.
  await page.addInitScript(() => {
    document.addEventListener("DOMContentLoaded", () => {
      (window as unknown as { __themeAtDcl: string | undefined }).__themeAtDcl = document.documentElement.dataset.theme;
    });
  });
  await page.reload();
  expect(await page.evaluate(() => (window as unknown as { __themeAtDcl: string | undefined }).__themeAtDcl)).toBe("dark");
  await expect(page.getByRole("button", { name: "Switch to light mode" })).toBeVisible();
  // Exactly the two server-rendered theme-color metas, both on the stored scheme's color.
  await expect(page.locator('meta[name="theme-color"]')).toHaveCount(2);
  await expect
    .poll(() => page.locator('meta[name="theme-color"]').evaluateAll((ms) => ms.map((m) => m.getAttribute("content"))))
    .toEqual([darkMeta, darkMeta]);
  expect(await bodyColor(page)).not.toBe(lightBody);

  await page.getByRole("button", { name: "Switch to light mode" }).click();
  await expect(page.locator("html[data-theme=light]")).toHaveCount(1);
  expect(await page.evaluate(() => localStorage.getItem("rizalai.theme"))).toBe("light");
  expect(await bodyColor(page)).toBe(lightBody);
});

test("with the system dark and nothing stored, dark applies and the button offers light", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/chapters");
  const lightBody = await bodyColor(page);
  await page.emulateMedia({ colorScheme: "dark" });
  await page.reload();
  expect(await page.evaluate(() => localStorage.getItem("rizalai.theme"))).toBeNull();
  expect(await page.evaluate(() => document.documentElement.hasAttribute("data-theme"))).toBe(false);
  await expect(page.getByRole("button", { name: "Switch to light mode" })).toBeVisible();
  expect(await bodyColor(page)).not.toBe(lightBody);
});

/** Play the mock lesson to the end: the story, the quiz by choice (plan 019), every exercise. */
async function play(page: import("@playwright/test").Page) {
  const bank = page.getByRole("group", { name: "Word bank" });
  const tap = async (ts: string[]) => {
    for (const t of ts) await bank.getByRole("button", { name: t, exact: true }).click();
  };
  const c = () => page.getByRole("button", { name: "Continue" }).click();
  const k = () => page.getByRole("button", { name: "Check" }).click();
  for (let i = 0; i < 4; i++) await c();
  await page.getByRole("button", { name: /Take the quiz/ }).click();
  await tap(["Marami", "ang", "bisita", "ngayong", "gabi"]);
  await k();
  await c();
  await tap(["A", "young", "man", "arrived"]);
  await k();
  await c();
  await tap(["Siya", "si", "Crisostomo", "Ibarra"]);
  await k();
  await c();
  await page.getByRole("radio", { name: "At Capitan Tiago's house" }).click();
  await k();
  await c();
  await tap(["Dumating", "ang", "isang", "binata"]);
  await k();
  await c();
  await page.getByRole("radio", { name: "Kapitan Tiago", exact: true }).click();
  await k();
  await c();
}

async function expectHeaderButton(page: import("@playwright/test").Page) {
  const button = page.locator("header").getByRole("button", { name: /Switch to (dark|light) mode/ });
  await expect(button).toBeVisible();
  const box = await button.boundingBox();
  expect(box?.width).toBeGreaterThanOrEqual(44);
  expect(box?.height).toBeGreaterThanOrEqual(44);
}

test("a stored light choice holds on a dark system, dark: utilities included", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/chapters");
  const lightBody = await bodyColor(page);
  // A probe wearing the chosen option's classes: a dark: utility over a plain one.
  const borderColor = () =>
    page.evaluate(() => {
      const probe = document.createElement("span");
      probe.className = "border border-primary dark:border-primary-text";
      document.body.appendChild(probe);
      const color = getComputedStyle(probe).borderTopColor;
      probe.remove();
      return color;
    });
  const lightBorder = await borderColor();

  await page.emulateMedia({ colorScheme: "dark" });
  await page.reload();
  const darkBorder = await borderColor();
  expect(darkBorder).not.toBe(lightBorder);

  await page.getByRole("button", { name: "Switch to light mode" }).click();
  await page.reload();
  await expect(page.locator("html[data-theme=light]")).toHaveCount(1);
  expect(await bodyColor(page)).toBe(lightBody);
  // With light stored on a dark system the dark: utility must not apply.
  expect(await borderColor()).toBe(lightBorder);
  await expect(page.locator('meta[name="theme-color"]')).toHaveCount(2);
  await expect(page.getByRole("button", { name: "Switch to dark mode" })).toBeVisible();
});

test("the runner and practice headers carry the button too", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/chapters");
  await page.getByRole("link", { name: /Placeholder: the dinner.*current/ }).click();
  await expectHeaderButton(page);
  // Practice has a header only with due items, which the mock serves after a
  // completion: finish the lesson, then open review from home.
  await play(page);
  await page.locator('[data-completion="saved"]').waitFor();
  await page.getByRole("link", { name: "Back to contents" }).click();
  await page.getByRole("link", { name: "Practice now" }).click();
  await expect(page.getByText(/Review 1 of \d+/)).toBeVisible();
  await expectHeaderButton(page);
});

test("the tree and runner headers are the navy bar with the gold rule", async ({ page }) => {
  const stripe = (header: import("@playwright/test").Locator) =>
    header.evaluate((el) => {
      const probe = document.createElement("span");
      probe.style.color = "var(--bar-gold)";
      document.body.appendChild(probe);
      const gold = getComputedStyle(probe).color;
      probe.remove();
      return { width: getComputedStyle(el).borderBottomWidth, isGold: getComputedStyle(el).borderBottomColor === gold };
    });
  await page.goto("/chapters");
  const treeHeader = page.getByRole("heading", { name: "RizalAI" }).locator("xpath=..");
  expect(await stripe(treeHeader)).toEqual({ width: "2px", isGold: true });
  // On a phone the tree's bar runs edge to edge, like the runner's.
  const box = await treeHeader.boundingBox();
  expect(box?.x).toBe(0);
  expect(box?.width).toBe(page.viewportSize()?.width);
  await page.goto("/lesson/0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d");
  expect(await stripe(page.locator("header").first())).toEqual({ width: "2px", isGold: true });
});

// Plan 013 E3 and G2: on narrow phones the tree header (the portrait, the
// wordmark, the stats and the theme button) fits: no horizontal overflow, the
// button wholly inside the viewport, and at least 8px between the wordmark's
// text and the first stat. 320 hides the portrait; 360 shows it, the
// tightest width with the portrait (the wordmark is 30px below 375).
test("the tree header fits a 320px and a 360px phone", async ({ page }) => {
  for (const width of [320, 360]) {
    await page.setViewportSize({ width, height: 640 });
    await page.goto("/chapters");
    const button = page.getByRole("button", { name: /Switch to (dark|light) mode/ });
    await expect(button).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `${width}`).toBeLessThanOrEqual(width);
    const box = (await button.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    const gap = await page.evaluate(() => {
      const range = document.createRange();
      range.selectNodeContents(document.querySelector("header h1")!);
      const control = document.querySelector("header button")!.getBoundingClientRect();
      return control.left - range.getBoundingClientRect().right;
    });
    expect(gap, `wordmark to first control at ${width}`).toBeGreaterThanOrEqual(8);
  }
});
