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
  await page.goto("/");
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
  await page.goto("/");
  const lightBody = await bodyColor(page);
  await page.emulateMedia({ colorScheme: "dark" });
  await page.reload();
  expect(await page.evaluate(() => localStorage.getItem("rizalai.theme"))).toBeNull();
  expect(await page.evaluate(() => document.documentElement.hasAttribute("data-theme"))).toBe(false);
  await expect(page.getByRole("button", { name: "Switch to light mode" })).toBeVisible();
  expect(await bodyColor(page)).not.toBe(lightBody);
});

/** Play the mock lesson; with right = false the first five answers are wrong (out of hearts). */
async function play(page: import("@playwright/test").Page, right: boolean) {
  const bank = page.getByRole("group", { name: "Word bank" });
  const tap = async (ts: string[]) => {
    for (const t of ts) await bank.getByRole("button", { name: t, exact: true }).click();
  };
  const c = () => page.getByRole("button", { name: "Continue" }).click();
  const k = () => page.getByRole("button", { name: "Check" }).click();
  await c();
  await c();
  await tap(right ? ["Marami", "ang", "bisita", "ngayong", "gabi"] : ["gabi"]);
  await k();
  await c();
  await c();
  await c();
  await tap(right ? ["A", "young", "man", "arrived"] : ["arrived"]);
  await k();
  await c();
  await tap(right ? ["Siya", "si", "Crisostomo", "Ibarra"] : ["Ibarra"]);
  await k();
  await c();
  await page.getByRole("radio", { name: right ? "At Capitan Tiago's house" : "At the church" }).click();
  await k();
  await c();
  await tap(right ? ["Dumating", "ang", "isang", "binata"] : ["binata"]);
  await k();
  await c();
  if (!right) return;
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
  await page.goto("/");
  const lightBody = await bodyColor(page);
  const halo = () => page.locator('[data-status="active"] span[aria-hidden]').evaluate((el) => getComputedStyle(el).borderTopColor);
  const lightHalo = await halo();

  await page.emulateMedia({ colorScheme: "dark" });
  await page.reload();
  const darkHalo = await halo();
  expect(darkHalo).not.toBe(lightHalo);

  await page.getByRole("button", { name: "Switch to light mode" }).click();
  await page.reload();
  await expect(page.locator("html[data-theme=light]")).toHaveCount(1);
  expect(await bodyColor(page)).toBe(lightBody);
  // The halo is dark:border-accent/60 in dark; with light stored it computes its light value.
  expect(await halo()).toBe(lightHalo);
  await expect(page.locator('meta[name="theme-color"]')).toHaveCount(2);
  await expect(page.getByRole("button", { name: "Switch to dark mode" })).toBeVisible();
});

test("the runner and practice headers carry the button too", async ({ page }) => {
  test.setTimeout(90_000);
  // The runner: the button after the hearts.
  await page.goto("/");
  await page.getByRole("button", { name: /Placeholder: the dinner.*active/ }).click();
  await page.getByRole("link", { name: "Start" }).click();
  await expectHeaderButton(page);
  // Practice has a header only with due items, which the mock serves after a
  // completion: finish the lesson, replay it into out of hearts, then refill.
  await play(page, true);
  await page.getByText(/day streak/).waitFor();
  await page.getByRole("link", { name: "Back to the path" }).click();
  await page.getByRole("button", { name: /Placeholder: the dinner.*done/ }).click();
  await page.getByRole("link", { name: "Review" }).click();
  await play(page, false);
  await page.getByRole("link", { name: "Practice to refill" }).click();
  await expect(page.getByText(/Review 1 of \d+/)).toBeVisible();
  await expectHeaderButton(page);
});

test("the tree and runner headers carry the red brand stripe", async ({ page }) => {
  const stripe = (header: import("@playwright/test").Locator) =>
    header.evaluate((el) => {
      const probe = document.createElement("span");
      probe.style.color = "var(--danger)";
      document.body.appendChild(probe);
      const danger = getComputedStyle(probe).color;
      probe.remove();
      return { width: getComputedStyle(el).borderBottomWidth, isDanger: getComputedStyle(el).borderBottomColor === danger };
    });
  await page.goto("/");
  const treeHeader = page.getByRole("heading", { name: "RizalAI" }).locator("xpath=..");
  expect(await stripe(treeHeader)).toEqual({ width: "2px", isDanger: true });
  // On a phone the tree's stripe runs edge to edge, like the runner's.
  const box = await treeHeader.boundingBox();
  expect(box?.x).toBe(0);
  expect(box?.width).toBe(page.viewportSize()?.width);
  await page.goto("/lesson/0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d");
  expect(await stripe(page.locator("header").first())).toEqual({ width: "2px", isDanger: true });
});

// Plan 013 E3 and G2: on narrow phones the tree header (the portrait, the
// wordmark, the stats and the theme button) fits: no horizontal overflow, the
// button wholly inside the viewport, and at least 8px between the wordmark's
// text and the first stat. 320 hides the portrait; 360 shows it, the
// tightest width with the portrait (the wordmark is 30px below 375).
test("the tree header fits a 320px and a 360px phone", async ({ page }) => {
  for (const width of [320, 360]) {
    await page.setViewportSize({ width, height: 640 });
    await page.goto("/");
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
      const stat = document.querySelector('header [aria-label="Streak"]')!.getBoundingClientRect();
      return stat.left - range.getBoundingClientRect().right;
    });
    expect(gap, `wordmark to first stat at ${width}`).toBeGreaterThanOrEqual(8);
  }
});
