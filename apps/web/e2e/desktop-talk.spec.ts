/**
 * The chat's round button and its small window from 768px wide (plan 023, D50), against the mock API.
 * - 10: at every scroll stop of the six pages, in English and Tagalog, on a tablet (768), a desktop
 *   (1280) and a wide screen (1920), the button is 16px inside the page's right edge (the framed
 *   card's on a tablet, the window's from 1280px), clear of the foot menu, of the bar at the top
 *   and of the start bar, and at the page's end it covers no link and no button
 * - 15: the small window opens above the button, right edge on right edge and 16px above it, at
 *   768, 900, 1024, 1279, 1280 and 1920 wide, at the top of a page, in its middle, at its end and
 *   on a one-screen page; it never covers the button, stays inside the framed card under 1280px
 *   and below the bar at the top wherever that bar shows; the page behind stays usable
 * - 15, 16: after a move to another page of the menu the window is still open with what was half
 *   typed, the new page's button says so, one press on it closes the window, and the close
 *   button and Escape return the focus to it
 * - 6: on the front page the button is away while the first screen's start button is on screen,
 *   except when the reader arrives with the window open
 * - 16: entering a lesson closes the window, and so does the Talk page
 * - 17: Escape with the language menu open closes only the menu; a second Escape closes the window
 * - 18: with the window open, Tab goes: the round button, the foot menu, the window, the round button
 * - 13, 16: a screen 844 by 390 (a phone held sideways) gets the sheet; growing the window keeps the
 *   chat open in its other form, with the focus where it was
 * - 5, 15: the contents page has exactly one round button at 900 and at 1280px, and across a
 *   resize between them with the window open
 * - 12: when the page is printed, nothing of the chat is on paper
 * The conversation in the small window, on the stand-in:
 * - 22, 23: Enter sends and Shift with Enter makes a new line; the focus stays in the text box;
 *   the answer follows with its quote marked
 * - 16: the conversation and what is half typed survive a move to another page through the menu
 * - 20: on /talk the same conversation is in the page: exactly one log and one text box, no dialog
 * - 31: nothing of it is in the browser's storage, and after a reload it is gone
 */
import { expect, test, type Page } from "@playwright/test";
import { roundButton, turnOn, walk } from "./talk";

const PAGES = ["/", "/works", "/life", "/quiz", "/contact", "/chapters"] as const;
const chat = (page: Page) => page.getByRole("dialog", { name: "Talk to Piso" });
const box = (page: Page) => page.getByRole("textbox", { name: "Your question" });

/**
 * Where the small window is against the round button, the page's column and the bar at the top.
 * The window reads the button's box once a frame, so two frames pass before anything is measured.
 */
async function place(page: Page) {
  return page.evaluate(async () => {
    const frame = () => new Promise((done) => requestAnimationFrame(() => done(null)));
    await frame();
    await frame();
    const win = document.querySelector('[data-talk="window"]');
    const button = document.getElementById("talk-button");
    if (!win || !button) return null;
    const w = win.getBoundingClientRect();
    const b = button.getBoundingClientRect();
    const column = document.querySelector("[data-app-column]")!;
    const c = column.getBoundingClientRect();
    const edge = parseFloat(getComputedStyle(column).borderLeftWidth);
    const top = document.querySelector("header")!;
    const inside = (el: Element | null) => {
      const r = el!.getBoundingClientRect();
      return r.top >= w.top && r.bottom <= w.bottom && r.left >= w.left && r.right <= w.right && r.top >= 0 && r.bottom <= window.innerHeight;
    };
    return {
      rightEdges: Math.round((w.right - b.right) * 10) / 10,
      gap: Math.round((b.top - w.bottom) * 10) / 10,
      overlap: w.left < b.right && b.left < w.right && w.top < b.bottom && b.top < w.bottom,
      onScreen: w.top >= 0 && w.left >= 0 && w.right <= document.documentElement.clientWidth && w.bottom <= window.innerHeight,
      insideColumn: w.left >= c.left + edge && w.right <= c.right - edge && w.top >= Math.max(0, c.top + edge),
      // The bar at the top stays on screen from 1280px and scrolls away under it. While any of it shows, the window is below it.
      underBar: top.getBoundingClientRect().bottom > 0 ? Math.round(w.top - top.getBoundingClientRect().bottom) : null,
      width: Math.round(w.width),
      height: Math.round(w.height),
      parts: [win.querySelector("button[aria-label]"), document.getElementById("talk-label"), document.getElementById("talk-box"), win.querySelector('button[type="submit"]')].every(inside),
    };
  });
}

/** Waits until the window rests on the button (it slides in over 150ms), then gives its place. */
async function atRest(page: Page) {
  await expect
    .poll(async () => {
      const now = await place(page);
      return now && [now.rightEdges, now.gap];
    })
    .toEqual([0, 16]);
  return (await place(page))!;
}

test("at every scroll stop the button is inside the page, clear of the foot menu, the top bar and the start bar", async ({ page }, testInfo) => {
  // Each of the three projects runs this at its own size: 768 by 1024, 1280 by 800, 1920 by 1080.
  test.setTimeout(180_000);
  const { width } = page.viewportSize()!;
  await page.emulateMedia({ reducedMotion: "reduce" });
  await turnOn(page);
  for (const lang of ["en", "tl"] as const) {
    await page.evaluate((choice) => localStorage.setItem("rizalai.lang", choice), lang);
    for (const path of PAGES) {
      await page.goto(path);
      await expect(page.locator('[data-talk="strip"]')).toBeAttached();
      await expect(page.getByRole("contentinfo")).toBeAttached();
      const { wrong, seen } = await walk(page);
      const where = `${lang} ${path} on ${testInfo.project.name}`;
      expect(wrong, where).toEqual([]);
      expect(seen.withButton, where).toBeGreaterThan(0);
      if (path !== "/") expect(seen.withoutButton, where).toBe(0);
      // 16px inside the page's right edge: the framed card's on a tablet, the window's from 1280px.
      expect(new Set(seen.fromBand), where).toEqual(new Set([16]));
      if (width < 1280) expect(Math.min(...seen.fromRight), where).toBeGreaterThan(16);
      else expect(new Set(seen.fromRight), where).toEqual(new Set([16]));
      // The contents page under 1024px has its start bar, and the button rides 16px above it at every stop.
      // Everywhere else it comes to rest 16px above the foot menu at the page's end.
      if (path === "/chapters" && width < 1024) {
        expect(new Set(seen.barGap), where).toEqual(new Set([16]));
      } else {
        expect(seen.barGap, where).toEqual([]);
        expect(Math.min(...seen.footGap), where).toBe(16);
      }
      // From 1280px the bar at the top stays on screen, and the button never reaches it.
      if (width >= 1280) expect(Math.min(...seen.underTop), where).toBeGreaterThan(0);
    }
  }
});

for (const [width, height] of [
  [768, 1024],
  [768, 480],
  [900, 800],
  [1024, 768],
  [1279, 800],
  [1280, 800],
  [1920, 1080],
] as const) {
  test(`${width} by ${height}: the small window rests on the button and never covers it`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "sets its own sizes; once is enough");
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await turnOn(page, "/life");
    // A long page (at its top, in its middle and at its end) and a page of one screen.
    for (const path of ["/life", "/contact"] as const) {
      await page.goto(path);
      await roundButton(page).click();
      await expect(chat(page)).toBeVisible();
      await expect(chat(page)).toHaveAttribute("data-form", "corner");
      const max = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
      if (path === "/contact" && height >= 768) expect(max, "a page of one screen").toBe(0);
      for (const y of [...new Set([0, Math.round(max / 2), Math.max(0, max - 40), max])]) {
        await page.evaluate((to) => window.scrollTo(0, to), y);
        const now = await atRest(page);
        const where = `${path} at ${y} of ${max}`;
        expect(now, where).toMatchObject({ rightEdges: 0, gap: 16, overlap: false, onScreen: true, parts: true });
        expect(now.width, where).toBe(384);
        // 32rem where there is room. On the shortest screen that gets this form it is 228px with the bar at the
        // top on screen, and its title, label, text box and Send are all still inside it (parts, above).
        expect(now.height, where).toBeGreaterThanOrEqual(height >= 768 ? 440 : 224);
        if (width < 1280) expect(now.insideColumn, `${where}: inside the framed card`).toBe(true);
        // It never lies over the bar at the top, whose language menu and theme button stay in reach.
        if (width >= 1280 || y === 0) expect(now.underBar, `${where}: below the bar at the top`).toBeGreaterThanOrEqual(16);
        else if (now.underBar !== null) expect(now.underBar, `${where}: below the bar at the top`).toBeGreaterThanOrEqual(16);
      }
      // The round button closes it with one press.
      await roundButton(page).click();
      await expect(chat(page)).toHaveCount(0);
    }
  });
}

test("the window stays open from page to page, the page behind stays usable, and three ways close it", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "desktop viewport only");
  await turnOn(page, "/works");
  const button = roundButton(page);
  await expect(button).toHaveAttribute("aria-expanded", "false");
  await button.click();
  await expect(chat(page)).toBeVisible();
  // Opened with a mouse: typing can start at once.
  await expect(box(page)).toBeFocused();
  await expect(chat(page)).toHaveAccessibleDescription(/^Piso is an AI character that speaks as Rizal\./);
  await expect(button).toHaveAttribute("aria-expanded", "true");
  await box(page).fill("Sino si Maria Clara");

  // The page behind is not held: it is not hidden from screen readers, it scrolls, and its controls work.
  expect(await page.locator("[data-app-column]").evaluate((el) => Boolean(el.closest("[aria-hidden=true], [inert]")))).toBe(false);
  await page.mouse.move(300, 300);
  await page.mouse.wheel(0, 60);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await expect(page.getByRole("button", { name: "Switch to light mode" })).toBeVisible();
  // A press on the page does not close it.
  await page.getByRole("heading", { level: 1, name: "The novels" }).click();
  await expect(chat(page)).toBeVisible();

  // Another page of the menu: still open, with what was half typed, and the new page's button says so.
  await page.getByRole("banner").getByRole("link", { name: "Life" }).click();
  await expect(page).toHaveURL(/\/life$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(chat(page)).toBeVisible();
  await expect(box(page)).toHaveValue("Sino si Maria Clara");
  await expect(button).toHaveAttribute("aria-expanded", "true");
  expect(await button.getAttribute("aria-controls")).toBe(await chat(page).getAttribute("id"));
  expect((await atRest(page)).overlap).toBe(false);

  // One press on the new page's button closes it.
  await button.click();
  await expect(chat(page)).toHaveCount(0);
  await expect(button).toHaveAttribute("aria-expanded", "false");

  // The close button returns the focus to the button of the page that is showing.
  await button.click();
  await expect(box(page)).toHaveValue("Sino si Maria Clara");
  await chat(page).getByRole("button", { name: "Close the chat" }).click();
  await expect(chat(page)).toHaveCount(0);
  await expect(button).toBeFocused();

  // Escape too, opened this time with the keyboard.
  await page.keyboard.press("Enter");
  await expect(box(page)).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(chat(page)).toHaveCount(0);
  await expect(button).toBeFocused();
});

test("arriving at the front page with the window open keeps the button there, since it is how the window is closed", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "desktop viewport only");
  await page.emulateMedia({ reducedMotion: "reduce" });
  // The front page alone: no button while the first screen's start button is on screen.
  await turnOn(page, "/");
  const start = page.getByRole("link", { name: "Start reading" }).first();
  await expect(start).toBeInViewport();
  await expect(page.locator("#talk-button")).toHaveCount(0);

  // From another page with the window open: the button is there at once, says the window is open, and closes it.
  await page.goto("/works");
  const button = roundButton(page);
  await button.click();
  await expect(chat(page)).toBeVisible();
  await page.getByRole("banner").getByRole("link", { name: "RizalAI" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(start).toBeInViewport();
  await expect(chat(page)).toBeVisible();
  await expect(button).toBeVisible();
  await expect(button).toHaveAttribute("aria-expanded", "true");
  expect(await atRest(page)).toMatchObject({ rightEdges: 0, gap: 16, overlap: false });
  await chat(page).getByRole("button", { name: "Close the chat" }).click();
  await expect(chat(page)).toHaveCount(0);
  // The focus has somewhere to go: the button stays until the first screen has been scrolled away once.
  await expect(button).toBeFocused();
  await page.evaluate(() => window.scrollTo(0, 1200));
  // Wait until the browser has seen the first screen leave. Scrolling down and back up within one frame is a
  // scroll the page never hears of, and the button would rightly stay.
  await expect(start).not.toBeInViewport();
  await expect(button).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(start).toBeInViewport();
  await expect(page.locator("#talk-button")).toHaveCount(0);
});

test("entering a lesson closes the window, and so does the Talk page", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "desktop viewport only");
  await turnOn(page, "/chapters");
  await roundButton(page).click();
  await expect(chat(page)).toBeVisible();
  await page.getByRole("link", { name: /Placeholder: the dinner.*current/ }).click();
  await expect(page).toHaveURL(/\/lesson\//);
  await expect(page.getByText("May hapunan sa bahay ni Kapitan Tiago.")).toBeVisible();
  await expect(chat(page)).toHaveCount(0);
  await expect(page.locator("#talk-button, [data-talk]")).toHaveCount(0);

  // Back on the contents the window is closed, and the button says so and opens it again.
  await page.goBack();
  await expect(page).toHaveURL(/\/chapters/);
  await expect(roundButton(page)).toHaveAttribute("aria-expanded", "false");
  await expect(chat(page)).toHaveCount(0);
  await roundButton(page).click();
  await expect(chat(page)).toBeVisible();

  await page.getByRole("banner").getByRole("link", { name: "Talk" }).click();
  await expect(page).toHaveURL(/\/talk$/);
  await expect(page.getByRole("heading", { level: 1, name: "Talk to Piso" })).toBeVisible();
  await expect(chat(page)).toHaveCount(0);
  await expect(page.locator("#talk-button")).toHaveCount(0);
});

test("Escape with the language menu open closes only the menu, and the next Escape closes the window", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "desktop viewport only");
  await turnOn(page, "/works");
  await roundButton(page).click();
  await expect(chat(page)).toBeVisible();
  const language = page.getByRole("button", { name: "Language: English" });
  await language.click();
  const tagalog = page.getByRole("button", { name: "Tagalog", exact: true });
  await expect(tagalog).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(tagalog).toHaveCount(0);
  await expect(language).toHaveAttribute("aria-expanded", "false");
  // A window that is closing is still in the page while it fades (150ms), so "visible" alone would pass for a
  // window on its way out. The round button says at once whether it is open, and the wait outlasts the fade.
  await expect(roundButton(page)).toHaveAttribute("aria-expanded", "true");
  await page.waitForTimeout(400);
  await expect(roundButton(page)).toHaveAttribute("aria-expanded", "true");
  await expect(chat(page)).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(chat(page)).toHaveCount(0);
  // The focus was not in the window, so it stays where the reader put it.
  await expect(language).toBeFocused();
});

test("with the window open, Tab goes: the round button, the foot menu, the window, the round button", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "desktop viewport only");
  await turnOn(page, "/contact");
  const button = roundButton(page);
  const who = () =>
    page.evaluate(() => {
      const el = document.activeElement!;
      const where = el.closest('[data-talk="window"]') ? "window" : el.closest("footer") ? "foot" : el.closest("main") ? "main" : el.closest("header") ? "top" : "";
      return `${where}: ${el.getAttribute("aria-label") || (el.textContent ?? "").trim() || el.tagName}`.trim();
    });
  const tab = async (times: number) => {
    const seen: string[] = [];
    for (let i = 0; i < times; i++) {
      await page.keyboard.press("Tab");
      seen.push(await who());
    }
    return seen;
  };

  // Closed: the button comes after the page's content and before the foot menu.
  await page.locator("main a").last().focus();
  expect(await tab(2)).toEqual([": Talk to Piso", "foot: Home"]);

  await button.focus();
  await page.keyboard.press("Enter");
  await expect(box(page)).toBeFocused();
  await button.focus();
  expect(await tab(13)).toEqual([
    "foot: Home",
    "foot: Works",
    "foot: Life",
    "foot: Talk",
    "foot: Quiz",
    "foot: Contact",
    "window: Close the chat",
    // While the conversation is empty, the two links of the credit for the coin's photograph (D52).
    "window: Photo of the coin by John Alan Elson, cropped and brightened (opens in a new tab)",
    "window: CC BY-SA 4.0 (opens in a new tab)",
    "window: Conversation",
    "window: Your question",
    "window: Send",
    ": Talk to Piso",
  ]);
});

test("a screen 844 by 390 gets the sheet, and a change of size keeps the chat open in its other form", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "sets its own sizes; once is enough");
  await page.setViewportSize({ width: 844, height: 390 });
  await turnOn(page, "/works");
  const button = roundButton(page);
  await button.click();
  await expect(chat(page)).toHaveAttribute("data-form", "sheet");
  // Wide enough for the small window, not tall enough: the sheet, with its controls all in view.
  await expect.poll(async () => Math.round((await chat(page).boundingBox())!.y + (await chat(page).boundingBox())!.height)).toBe(390);
  for (const part of [chat(page).getByRole("button", { name: "Close the chat" }), box(page), chat(page).getByRole("button", { name: "Send" })]) {
    await expect(part).toBeInViewport({ ratio: 1 });
  }
  await box(page).fill("half typed");
  await expect(box(page)).toBeFocused();

  // The window is made larger: the same chat, now the small window, and the reader is still typing.
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(chat(page)).toHaveAttribute("data-form", "corner");
  await expect(chat(page)).toHaveCount(1);
  await expect(box(page)).toHaveValue("half typed");
  await expect(box(page)).toBeFocused();
  await expect(button).toHaveAttribute("aria-expanded", "true");
  expect(await atRest(page)).toMatchObject({ rightEdges: 0, gap: 16, overlap: false });
  // The page behind is usable again.
  expect(await page.locator("[data-app-column]").evaluate((el) => Boolean(el.closest("[aria-hidden=true], [inert]")))).toBe(false);

  // And smaller again: the sheet, still open.
  await chat(page).getByRole("button", { name: "Close the chat" }).focus();
  await page.setViewportSize({ width: 700, height: 800 });
  await expect(chat(page)).toHaveAttribute("data-form", "sheet");
  await expect(box(page)).toHaveValue("half typed");
  // The focus was not in the text box, so it is on the sheet and no keyboard is raised.
  await expect(box(page)).not.toBeFocused();
  await page.keyboard.press("Escape");
  await expect(chat(page)).toHaveCount(0);
  await expect(button).toBeFocused();
});

test("the contents page has exactly one round button on each side of 1024px, and across a resize with the window open", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "sets its own sizes; once is enough");
  await page.setViewportSize({ width: 900, height: 800 });
  await turnOn(page, "/chapters");
  const buttons = page.locator("#talk-button");
  await expect(roundButton(page)).toBeVisible();
  await expect(buttons).toHaveCount(1);
  // Under 1024px the start bar is there, and the button is the last thing in the page's content before it.
  const startBar = page.locator("main .rule-double-top.sticky");
  await expect(startBar).toBeVisible();
  expect(await buttons.evaluate((el) => Boolean(el.closest("main")))).toBe(true);
  const gap = async () => Math.round((await startBar.boundingBox())!.y - (await buttons.boundingBox())!.y - (await buttons.boundingBox())!.height);
  expect(await gap()).toBe(16);

  await roundButton(page).click();
  await expect(chat(page)).toBeVisible();
  const first = await atRest(page);
  expect(first).toMatchObject({ rightEdges: 0, gap: 16, overlap: false, insideColumn: true, parts: true });
  // With one chapter the start bar is in the middle of the page and the button rides on it: the window
  // has less room above it, and still keeps clear of the bar at the top.
  expect(first.underBar).toBeGreaterThanOrEqual(16);

  // Across 1024px with the window open: one button at every width, the window still open and still on it.
  for (const width of [1023, 1024, 1280, 1024, 1023, 900]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(buttons).toHaveCount(1);
    await expect(chat(page)).toBeVisible();
    await expect(roundButton(page)).toHaveAttribute("aria-expanded", "true");
    expect(await atRest(page), `at ${width}`).toMatchObject({ rightEdges: 0, gap: 16, overlap: false });
    // From 1024px there is no start bar, and the button is before the foot menu, outside the page's content.
    expect(await buttons.evaluate((el) => Boolean(el.closest("main"))), `at ${width}`).toBe(width < 1024);
    if (width < 1024) await expect(startBar).toBeVisible();
    else await expect(startBar).toBeHidden();
  }
  // The button of the form now showing closes it with one press.
  await roundButton(page).click();
  await expect(chat(page)).toHaveCount(0);
});

test("when the page is printed, nothing of the chat is on paper", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "desktop viewport only");
  const onPaper = () =>
    page.evaluate(() =>
      [...document.querySelectorAll("#talk-button, [data-talk]")].filter((el) => {
        const r = el.getBoundingClientRect();
        return getComputedStyle(el).display !== "none" && (r.width > 0 || r.height > 0);
      }).length,
    );
  // The small window, open.
  await turnOn(page, "/works");
  await roundButton(page).click();
  await expect(chat(page)).toBeVisible();
  expect(await onPaper()).toBeGreaterThanOrEqual(4);
  await page.emulateMedia({ media: "print" });
  expect(await onPaper()).toBe(0);
  await expect(page.getByRole("heading", { level: 1, name: "The novels" })).toBeVisible();
  await page.emulateMedia({ media: "screen" });
  await roundButton(page).click();
  await expect(chat(page)).toHaveCount(0);

  // The sheet, open, with its dimmed layer.
  await page.setViewportSize({ width: 600, height: 800 });
  await roundButton(page).click();
  await expect(chat(page)).toHaveAttribute("data-form", "sheet");
  expect(await onPaper()).toBeGreaterThanOrEqual(5);
  await page.emulateMedia({ media: "print" });
  expect(await onPaper()).toBe(0);
});

const QUOTE = "su casa, como su país, no cerraba las puertas á nadie, como no fuese al comercio ó á toda idea nueva ó atrevida";

test("in the small window Enter sends, Shift with Enter makes a new line, and the answer follows with its quote marked", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "desktop viewport only");
  await turnOn(page, "/works");
  await roundButton(page).click();
  await expect(box(page)).toBeFocused();
  await expect(box(page)).toHaveAttribute("enterkeyhint", "send");
  const log = chat(page).getByRole("log", { name: "Conversation" });

  // Enter with nothing typed sends nothing and adds no line.
  await page.keyboard.press("Enter");
  await expect(box(page)).toHaveValue("");
  await expect(log).toBeEmpty();

  // Two short lines: without the line break they would fit on one.
  await page.keyboard.type("Tiago's house,");
  await page.keyboard.press("Shift+Enter");
  await page.keyboard.type("what was it like?");
  await expect(box(page)).toHaveValue("Tiago's house,\nwhat was it like?");
  await expect(log).toBeEmpty();
  await page.keyboard.press("Enter");
  // The question shows at once with its line break kept, the box is empty, and the focus has not moved.
  await expect(log.locator('[data-says="you"] p').last()).toHaveText("Tiago's house,\nwhat was it like?");
  expect(await log.locator('[data-says="you"] p').last().evaluate((el) => el.getBoundingClientRect().height > parseFloat(getComputedStyle(el).lineHeight) * 1.5)).toBe(true);
  await expect(log.getByText("Writing an answer")).toBeVisible();
  await expect(box(page)).toHaveValue("");
  await expect(box(page)).toBeFocused();
  // While the answer is on its way, Enter sends nothing more, and the words stay in the box.
  await page.keyboard.type("too soon");
  await page.keyboard.press("Enter");
  await expect(box(page)).toHaveValue("too soon");
  await expect(log.locator('[data-says="you"]')).toHaveCount(1);

  const answer = log.locator('[data-state="answered"]');
  await expect(answer.locator("mark")).toHaveText(QUOTE);
  await expect(answer.locator("mark")).toHaveAttribute("lang", "es");
  await expect(answer.locator("cite").first()).toHaveText("Noli Me Tángere, chapter 1, in the Spanish of 1887");
  await expect(answer.locator("p").first()).toHaveText("Piso, AI as Rizal");
  await expect(box(page)).toBeFocused();
  // Now it goes.
  await page.keyboard.press("Enter");
  await expect(log.locator('[data-says="you"]')).toHaveCount(2);
  await expect(log.locator('[data-state="answered"]')).toHaveCount(2);

  // The window is where it was, on the button, and the conversation scrolls inside it.
  expect((await atRest(page)).parts).toBe(true);
  expect(await log.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);

  // Send by its button, pressed with the mouse: the focus does not leave the text box at any moment.
  await page.keyboard.type("A third question");
  await box(page).evaluate((el) => {
    (window as unknown as { leftBox: number }).leftBox = 0;
    el.addEventListener("blur", () => ((window as unknown as { leftBox: number }).leftBox += 1));
  });
  await chat(page).getByRole("button", { name: "Send" }).click();
  await expect(log.locator('[data-says="you"]')).toHaveCount(3);
  await expect(box(page)).toBeFocused();
  expect(await page.evaluate(() => (window as unknown as { leftBox: number }).leftBox)).toBe(0);
});

test("the conversation and what is half typed go from page to page, are the Talk page's too, and are gone after a reload", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "desktop viewport only");
  await turnOn(page, "/works");
  await roundButton(page).click();
  const log = page.getByRole("log", { name: "Conversation" });
  await box(page).fill("Who was Capitan Tiago?");
  await page.keyboard.press("Enter");
  await expect(log.locator("mark")).toHaveText(QUOTE);
  await box(page).fill("Is there a spoiler?");
  await page.keyboard.press("Enter");
  await expect(log.getByRole("button", { name: "Show the answer" })).toBeVisible();
  await box(page).fill("half typed");
  const entries = () => log.locator("[data-says]").evaluateAll((all) => all.map((entry) => `${(entry as HTMLElement).dataset.says} ${(entry as HTMLElement).dataset.state ?? ""}`.trim()));
  const before = ["you", "piso answered", "you", "piso warning"];
  expect(await entries()).toEqual(before);

  // Another page of the menu: the window is still open, with the same conversation and the half-typed text.
  await page.getByRole("banner").getByRole("link", { name: "Life" }).click();
  await expect(page).toHaveURL(/\/life$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(chat(page)).toBeVisible();
  expect(await entries()).toEqual(before);
  await expect(log.locator("mark")).toHaveText(QUOTE);
  await expect(box(page)).toHaveValue("half typed");

  // The Talk page: the window is closed and the same conversation is in the page. One chat, not two, and not
  // for a moment: the window fades out for 150ms, and the page's chat waits for it. Counted at every frame.
  await page.evaluate(() => {
    const most = { logs: 0, boxes: 0, labels: 0, frames: 0 };
    (window as unknown as { mostChats: typeof most }).mostChats = most;
    const count = () => {
      most.logs = Math.max(most.logs, document.querySelectorAll('[role="log"]').length);
      most.boxes = Math.max(most.boxes, document.querySelectorAll("#talk-box").length);
      most.labels = Math.max(most.labels, document.querySelectorAll("#talk-label").length);
      most.frames += 1;
      requestAnimationFrame(count);
    };
    count();
    new MutationObserver(count).observe(document.body, { childList: true, subtree: true });
  });
  await page.getByRole("banner").getByRole("link", { name: "Talk" }).click();
  await expect(page).toHaveURL(/\/talk$/);
  await expect(page.getByRole("heading", { level: 1, name: "Talk to Piso" })).toBeVisible();
  await expect(page.locator("main").getByRole("log", { name: "Conversation" })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("log")).toHaveCount(1);
  await expect(page.getByRole("textbox")).toHaveCount(1);
  await expect(page.locator("#talk-button")).toHaveCount(0);
  await expect(page.locator("main").getByRole("log")).toHaveCount(1);
  const most = await page.evaluate(() => (window as unknown as { mostChats: { logs: number; boxes: number; labels: number; frames: number } }).mostChats);
  expect(most).toMatchObject({ logs: 1, boxes: 1, labels: 1 });
  expect(most.frames).toBeGreaterThan(5);
  expect(await entries()).toEqual(before);
  await expect(box(page)).toHaveValue("half typed");
  // The warning's choice works here as in the window, and puts the focus in the text box.
  await log.getByRole("button", { name: "Show the answer" }).click();
  await expect(box(page)).toBeFocused();
  await expect(log.locator('[data-state="answered"]')).toHaveCount(2);
  await expect(box(page)).toHaveValue("half typed");

  // Back on a page with the button, the window opens on that same conversation.
  await page.getByRole("banner").getByRole("link", { name: "Works" }).click();
  await expect(page).toHaveURL(/\/works$/);
  await expect(chat(page)).toHaveCount(0);
  await roundButton(page).click();
  await expect(chat(page).getByRole("log").locator('[data-state="answered"]')).toHaveCount(2);
  await expect(box(page)).toHaveValue("half typed");

  // Nothing of it is in the browser's storage (behavior 31)...
  const stored = await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie]));
  expect(stored).toContain("rizalai.talk");
  for (const words of ["Capitan Tiago", "spoiler", "half typed", "su casa", "sample answer"]) expect(stored).not.toContain(words);
  expect(await page.evaluate(async () => (await indexedDB.databases()).length)).toBe(0);

  // ...so a reload starts an empty conversation, in the window and on the Talk page.
  await page.reload();
  await roundButton(page).click();
  await expect(chat(page).getByRole("log")).toBeEmpty();
  await expect(box(page)).toHaveValue("");
  await expect(chat(page).getByText("Ask Piso about Rizal's life, his travels or his two novels.")).toBeVisible();
  await page.goto("/talk");
  await expect(page.getByRole("log", { name: "Conversation" })).toBeEmpty();
  await expect(box(page)).toHaveValue("");
});
