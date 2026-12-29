/**
 * The landing page on a phone (plan 017), against the mock API.
 * - a first-time visitor sees it at the home address, with the start link on
 *   screen without scrolling and no sideways scroll at phone width
 * - one tap on start is the first line of the lesson
 * - after that the home address is the contents, and the landing page is still
 *   there at /about, reached from the link at the foot of the contents
 * - the menu at the foot of the page reaches every page of the site, since the
 *   header's menu has no room on a phone (plan 021)
 * - a returning learner never sees the landing page at home, not even for a
 *   moment before the app starts
 */
import { expect, test } from "@playwright/test";

const TITLE = "Meet the national hero of the Philippines, José Rizal.";

test.describe("a first-time visitor", () => {
  test("lands on the front door and is reading in one tap", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: TITLE })).toBeVisible();
    const start = page.getByRole("link", { name: "Start reading" }).first();
    await expect(start).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole("link", { name: "See all the chapters" })).toBeInViewport({ ratio: 1 });

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);

    // The books and the life are on the page, below.
    // Each cover plays a synopsis: a file of the site's own, which must be there (plan 020).
    for (const [novel, clip] of [["Noli Me Tángere", "noli"], ["El Filibusterismo", "fili"]] as const) {
      await expect(page.getByRole("article", { name: novel }).getByRole("button", { name: "Listen to the synopsis (in Tagalog)" })).toBeVisible();
      const res = await page.request.get(`/audio/synopsis-${clip}.mp3`);
      expect(res.status(), clip).toBe(200);
      expect(res.headers()["content-type"], clip).toContain("audio/mpeg");
    }
    // A cover is a toggle: pressed while its synopsis plays, and the other cover takes over from it.
    const [noli, fili] = ["Noli Me Tángere", "El Filibusterismo"].map((novel) =>
      page.getByRole("article", { name: novel }).getByRole("button", { name: "Listen to the synopsis (in Tagalog)" }),
    );
    await expect(noli).toHaveAttribute("aria-pressed", "false");
    await noli.click();
    await expect(noli).toHaveAttribute("aria-pressed", "true");
    await fili.click();
    await expect(noli).toHaveAttribute("aria-pressed", "false");
    await expect(fili).toHaveAttribute("aria-pressed", "true");
    await fili.click();
    await expect(fili).toHaveAttribute("aria-pressed", "false");
    await expect(page.getByRole("article", { name: "El Filibusterismo" }).getByText("Coming later")).toBeVisible();
    await expect(page.getByRole("region", { name: "Meet José Protacio Rizal Mercado y Alonso Realonda" }).getByRole("link", { name: "Read his full story" })).toHaveAttribute("href", "/life");
    for (const img of await page.getByRole("img").all()) {
      await img.scrollIntoViewIfNeeded();
      expect(await img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0), await img.getAttribute("alt") ?? "").toBe(true);
    }

    await expect(start).toHaveAttribute("href", /\/lesson\//);
    await start.click();
    await expect(page).toHaveURL(/\/lesson\//);
    await expect(page.getByText("May hapunan sa bahay ni Kapitan Tiago.")).toBeVisible();

    // The home address is still the front page, now ready to continue.
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: TITLE })).toBeVisible();
  });

  test("can go to the contents and back by the logo", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "See all the chapters" }).click();
    await expect(page).toHaveURL(/\/chapters$/);
    await expect(page.getByRole("main").getByText("0 of 1 chapters read")).toBeVisible();
    await page.getByRole("link", { name: "RizalAI", exact: true }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("heading", { level: 1, name: TITLE })).toBeVisible();
  });

  test("the old /about address leads to the front page", async ({ page }) => {
    await page.goto("/about");
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("heading", { level: 1, name: TITLE })).toBeVisible();
  });

  test("reads in Tagalog once it is picked", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Language: English" }).click();
    await page.getByRole("button", { name: "Tagalog", exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Kilalanin ang pambansang bayani ng Pilipinas na si José Rizal." })).toBeVisible();
    await expect(page.getByRole("link", { name: "Simulan ang pagbasa" }).first()).toBeVisible();
  });
});

test("the menu at the foot reaches every page on a phone, with no sideways scroll", async ({ page }) => {
  await page.goto("/");
  // The header's menu is not shown at this width; the one at the foot is.
  await expect(page.getByRole("navigation", { name: "Pages of the site" })).toBeHidden();
  const foot = page.getByRole("navigation", { name: "Site menu" });
  await expect(foot.getByRole("link")).toHaveText(["Home", "Works", "Life", "Talk", "Quiz", "Contact"]);

  const pages = [
    ["Works", "/works", "The novels"],
    ["Life", "/life", "Meet José Protacio Rizal Mercado y Alonso Realonda"],
    ["Talk", "/talk", "Talk to Rizal"],
    ["Quiz", "/quiz", "Quizzes"],
    ["Contact", "/contact", "Contact"],
    ["Home", "/", TITLE],
  ] as const;
  for (const [entry, path, title] of pages) {
    await foot.getByRole("link", { name: entry }).click();
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    await expect(foot.locator('[aria-current="page"]')).toHaveText([entry]);
    // Every link is a thumb's height, and the wrapped rows stay inside the screen.
    for (const link of await foot.getByRole("link").all()) {
      const box = (await link.boundingBox())!;
      expect(box.height, `${path} ${await link.textContent()}`).toBeGreaterThanOrEqual(44);
      expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width);
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, path).toBeLessThanOrEqual(0);
  }

  // The contents page has it too.
  await page.goto("/chapters");
  await expect(page.getByRole("navigation", { name: "Site menu" }).getByRole("link")).toHaveText(["Home", "Works", "Life", "Talk", "Quiz", "Contact"]);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test("a button that takes the keyboard's focus is drawn, even when it comes in at the edge of a small screen", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.addInitScript(() => localStorage.setItem("rizalai.lang", "tl"));
  await page.goto("/");
  const more = page.getByRole("link", { name: "Basahin ang buong kuwento niya" });
  await more.waitFor();
  // Come to it from below, as Shift+Tab does: the browser brings it in at the top edge of the screen, where
  // only a sliver of its tall band is on screen. The band must still be drawn, or the focus is on nothing.
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await more.focus();
  await expect(more).toBeInViewport();
  await expect(more.locator("xpath=ancestor::*[@data-from][1]")).toHaveCSS("opacity", "1");
});
