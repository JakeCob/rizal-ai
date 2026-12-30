/**
 * Plan 025: the menu button in the bar on a phone.
 * - 1: every page with the bar has a "Menu" button at the bar's right end, 44px or more, closed
 * - 3, 4, 5: it opens six links under it, the current page marked; an entry goes to its page, and the list is closed there
 * - 6, 7: Escape closes it with the focus back on the button; a press outside and a second press close it
 * - 9: at 320 and 375px, in both languages, the bar's parts keep apart and inside the bar, the open list is
 *   inside the window, and the page has no sideways scroll
 * - 10: a lesson has no bar and no menu button
 * - from the review: in a window too short for six entries the list stays in the window and scrolls
 */
import { expect, test, type Page } from "@playwright/test";
import { BAR_PAGES, menuButton, menuList } from "./menu";

/** The boxes of the bar's own parts that are on screen, left to right, and the bar's. */
async function barParts(page: Page) {
  return page.getByRole("banner").evaluate((bar) => {
    const box = (el: Element) => {
      const r = el.getBoundingClientRect();
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height };
    };
    // The logo's link has no box of its own (display: contents), so its picture stands for it.
    const parts = [...bar.children]
      .map((el) => (getComputedStyle(el).display === "contents" ? el.firstElementChild! : el))
      .filter((el) => el.getBoundingClientRect().width > 0)
      .map(box)
      .sort((a, b) => a.left - b.left);
    return { bar: box(bar), parts, sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  });
}

test("every page with the bar has the menu button at the bar's right end, 44px or more, closed", async ({ page }) => {
  for (const path of BAR_PAGES) {
    await page.goto(path);
    const button = menuButton(page);
    await expect(button, path).toBeVisible();
    await expect(button, path).toHaveAttribute("aria-expanded", "false");
    await expect(menuList(page), path).toHaveCount(0);
    const box = (await button.boundingBox())!;
    expect(box.width, path).toBeGreaterThanOrEqual(44);
    expect(box.height, path).toBeGreaterThanOrEqual(44);
    // The last thing in the bar, and the last button the Tab key meets there.
    const { parts } = await barParts(page);
    expect(Math.round(parts.at(-1)!.left), path).toBe(Math.round(box.x));
    await expect(page.getByRole("banner").getByRole("button").last(), path).toHaveAccessibleName("Menu");
  }
});

test("the list opens under the button with six links, marks the page being read, and an entry goes to its page", async ({ page }) => {
  await page.goto("/works");
  const button = menuButton(page);
  await button.click();
  await expect(button).toHaveAttribute("aria-expanded", "true");
  const list = menuList(page);
  await expect(list).toBeVisible();
  await expect(list).toHaveAccessibleName("Pages of the site");
  expect(await list.getByRole("link").evaluateAll((links) => links.map((l) => [l.textContent, l.getAttribute("href")]))).toEqual([
    ["Home", "/"],
    ["Works", "/works"],
    ["Life", "/life"],
    ["Talk", "/talk"],
    ["Quiz", "/quiz"],
    ["Contact", "/contact"],
  ]);
  await expect(list.locator('[aria-current="page"]')).toHaveText(["Works"]);

  // Under the button, and over the page: nothing of the page is pushed down.
  const listBox = (await list.boundingBox())!;
  const buttonBox = (await button.boundingBox())!;
  expect(listBox.y).toBeGreaterThanOrEqual(buttonBox.y + buttonBox.height - 1);
  for (const link of await list.getByRole("link").all()) {
    expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }

  await list.getByRole("link", { name: "Life" }).click();
  await expect(page).toHaveURL(/\/life$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Rizal");
  await expect(menuList(page)).toHaveCount(0);
  await expect(menuButton(page)).toHaveAttribute("aria-expanded", "false");

  // On the new page the list marks the new page.
  await menuButton(page).click();
  await expect(menuList(page).locator('[aria-current="page"]')).toHaveText(["Life"]);
  await menuList(page).getByRole("link", { name: "Home" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(menuList(page)).toHaveCount(0);
});

test("Escape closes the list with the focus back on the button; a press outside and a second press close it too", async ({ page }) => {
  await page.goto("/contact");
  const button = menuButton(page);

  await button.click();
  await expect(menuList(page)).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(menuList(page).getByRole("link", { name: "Home" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(menuList(page)).toHaveCount(0);
  await expect(button).toBeFocused();

  await button.click();
  await expect(menuList(page)).toBeVisible();
  await page.getByRole("main").click({ position: { x: 20, y: 300 } });
  await expect(menuList(page)).toHaveCount(0);

  await button.click();
  await expect(menuList(page)).toBeVisible();
  await button.click();
  await expect(menuList(page)).toHaveCount(0);
  await expect(button).toHaveAttribute("aria-expanded", "false");
});

for (const [width, height] of [
  [320, 568],
  [375, 667],
] as const) {
  for (const lang of ["en", "tl"] as const) {
    test(`${width}px, ${lang}: the bar's parts keep apart and inside the bar, the open list is inside the window, and nothing scrolls sideways`, async ({ page }) => {
      test.setTimeout(90_000);
      await page.setViewportSize({ width, height });
      await page.goto("/contact");
      await page.evaluate((choice) => localStorage.setItem("rizalai.lang", choice), lang);
      for (const path of BAR_PAGES) {
        const where = `${path} at ${width}px in ${lang}`;
        await page.goto(path);
        const button = menuButton(page);
        await expect(button, where).toBeVisible();
        const closed = await barParts(page);
        expect(closed.sideways, where).toBe(0);
        for (const [i, part] of closed.parts.entries()) {
          expect(part.left, where).toBeGreaterThanOrEqual(closed.bar.left);
          expect(part.right, where).toBeLessThanOrEqual(closed.bar.right + 0.5);
          if (i > 0) expect(part.left, where).toBeGreaterThanOrEqual(closed.parts[i - 1].right - 0.5);
        }

        await button.click();
        const list = menuList(page);
        await expect(list, where).toBeVisible();
        await expect(list.getByRole("link"), where).toHaveCount(6);
        // The language took: the first entry is in it.
        await expect(list.getByRole("link").first(), where).toHaveText(lang === "tl" ? "Unang pahina" : "Home");
        const box = (await list.boundingBox())!;
        expect(box.x, where).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width, where).toBeLessThanOrEqual(width);
        expect(box.y + box.height, where).toBeLessThanOrEqual(height);
        expect((await barParts(page)).sideways, where).toBe(0);
      }
    });
  }
}

for (const [width, height] of [
  [568, 260],
  [900, 300],
] as const) {
  test(`${width} by ${height}: in a window too short for six entries (a phone on its side), the list stays in the window and scrolls to its last entry`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/works");
    await menuButton(page).click();
    const list = menuList(page);
    await expect(list).toBeVisible();
    const box = (await list.boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(height);
    const contact = list.getByRole("link", { name: "Contact" });
    await expect(contact).not.toBeInViewport({ ratio: 1 });
    await contact.scrollIntoViewIfNeeded();
    await expect(contact).toBeInViewport({ ratio: 1 });
    // The list scrolled, not the page: it is still open, and the page is where it was.
    await expect(list).toBeVisible();
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });
}

test("a lesson has no bar and no menu button", async ({ page }) => {
  await page.goto("/lesson/0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d");
  await expect(page.getByRole("main")).toBeVisible();
  await expect(page.getByRole("button", { name: "Menu" })).toHaveCount(0);
});
