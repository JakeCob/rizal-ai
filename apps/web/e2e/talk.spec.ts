/**
 * The chat's round button and its sheet on a phone (plan 023, D50), against the mock API.
 * - 1, 2: the chat is off until an address with ?talk=on is opened, also among other parameters;
 *   it stays on after a reload and on pages reached by a link, and ?talk=off ends it
 * - 1, 34: off, a page holds no element of the chat and asks for none of its files; on, it asks
 *   for them (the same listener hears them, so the silence means something)
 * - 8: at every scroll stop of the six pages, in English and Tagalog, at 320x568, 375x667, 375x500
 *   and 320x460, the button never meets the start bar or the foot menu, stays 16px inside the
 *   screen, and at the page's end covers no link and no button
 * - 6 (changed by plan 032): on the front page it is there from the first screen on, and absent only
 *   while it would lie on the start button or the link under it (a short phone in Tagalog)
 * - 8: with a phone's safe area of 34px it keeps clear of the home indicator and rides on the taller bar
 * - 9: a link that lies beside the button at the foot of the screen can be pressed
 * - 13: a tap opens the sheet: focus on the sheet and not in the text box, the page behind does
 *   not scroll and is hidden from screen readers; Escape, the close button, a press outside and
 *   a drag down each close it, and focus returns to the button
 * - 11: the focused button's ring shows over a navy band and over paper, in both themes
 * - 4: a file of the chat that fails to load leaves the page whole, with no button
 * - 16: the sheet closes when the page changes (the browser's Back)
 * - 7: no button inside a lesson, in practice or on the Talk page
 * - 14, 21: with a keyboard's height taken from the sheet (also on the smallest phone), and in a
 *   window 320 by 256, the close button, the whole AI line, the text box and Send are in view,
 *   and the conversation is what gives way
 * The conversation in the sheet, on the stand-in:
 * - 22, 24, 25: a question sent with the Send button shows at once, then "Writing an answer", then
 *   the answer as one new entry, with the quote marked, in Spanish, and its source beside it; the
 *   focus stays in the text box
 * - 23: on a touch keyboard Enter makes a new line and sends nothing
 * - 26: "Where this comes from" opens the passage and brings it into view
 * - 27: a question with "spoiler" gets the warning, and the answer only after agreeing
 * - 30: a question with "error" gets the failure line, and "Try again" brings the answer
 * - 28: the eleventh question of a visit gets "resting", and the text box stays usable
 * - 32: a new entry is followed only if the reader was at the conversation's end
 * - 20: /talk shows the chat in the page, and "Coming later" on a device that hid the chat
 * - plan 027 (D53): a visitor who never opened a link with talk in it gets the button, the chat
 *   on the Talk page, no button in a lesson, and can hide it all with ?talk=off
 * - 21: in a window 320 by 256, with a conversation in the sheet, the close button, the text box
 *   and Send are still in view, and the conversation scrolls
 */
import { expect, test, type Page } from "@playwright/test";
import { roundButton, turnOn, walk } from "./talk";

/** A file of the chat that is fetched on demand: on the dev server its address holds its module's path. */
const CHAT_FILE = /Talk(Button|Window|PageChat)/;

/**
 * Of the files asked for, the ones that hold the chat's code, by the part they hold.
 *
 * A name alone does not tell. Turbopack (the bundler of `pnpm dev`, of GitHub's
 * run and of the real build) gives a page that may ask for a part a pointer of
 * a few hundred bytes, named after the part, which only lists the files to
 * fetch once the part is wanted. The Talk page gets one with the chat off
 * (647 bytes when this was written). It is not the chat, so it is left out
 * here, by what it holds: it calls itself an "async loader" and is under 2 kB.
 * The other bundler (`next dev` with no flag) makes no pointers.
 */
async function chatParts(page: Page, asked: string[]): Promise<string[]> {
  const parts = new Set<string>();
  for (const url of new Set(asked)) {
    const body = await (await page.request.get(url)).text();
    if (body.length < 2000 && body.includes("async loader")) continue;
    parts.add(CHAT_FILE.exec(url)![0]);
  }
  return [...parts].sort();
}
const SIZES = [
  [320, 568],
  [375, 667],
  [375, 500],
  [320, 460],
] as const;
const PAGES = ["/", "/works", "/life", "/quiz", "/contact", "/chapters"] as const;

const sheet = (page: Page) => page.getByRole("dialog", { name: "Talk to Piso" });

// Every test here starts as a device that chose ?talk=off (playwright.config.ts), unless it says otherwise.
test.describe("a visitor who never opened a link with talk in it (plan 027, D53)", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("gets the round button, which opens Piso's window with its two labels, and nothing is stored for it", async ({ page }) => {
    await page.goto("/works");
    await expect(roundButton(page)).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem("rizalai.talk"))).toBeNull();
    const photo = roundButton(page).locator("img");
    await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBeGreaterThan(0);

    await roundButton(page).tap();
    await expect(sheet(page)).toBeVisible();
    await expect(sheet(page).getByText(/^Piso is an AI character that speaks as Rizal\./)).toBeVisible();
    await expect(sheet(page).getByText("Test version: every answer here is a sample.")).toBeVisible();

    // On the next page too, and after a reload.
    await sheet(page).getByRole("button", { name: "Close the chat" }).tap();
    await page.getByRole("navigation", { name: "Site menu" }).getByRole("link", { name: "Quiz" }).click();
    await expect(page).toHaveURL(/\/quiz$/);
    await expect(roundButton(page)).toBeVisible();
    await page.reload();
    await expect(roundButton(page)).toBeVisible();
  });

  test("gets the chat itself on the Talk page, in place of Coming later", async ({ page }) => {
    await page.goto("/talk");
    await expect(page.getByRole("log", { name: "Conversation" })).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Your question" })).toBeVisible();
    await expect(page.getByText("Coming later")).toHaveCount(0);
    await expect(page.getByText("Test version: every answer here is a sample.")).toBeVisible();
  });

  test("has the round button on the front page's first screen, beside the start button and not on it, and none inside a lesson (plan 032)", async ({ page }) => {
    await page.goto("/");
    const start = page.getByRole("link", { name: "Start reading" }).first();
    await expect(roundButton(page)).toBeVisible();
    await expect(start).toBeInViewport();
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    const [coin, link] = [await roundButton(page).boundingBox(), await start.boundingBox()];
    const meets = coin!.x < link!.x + link!.width && link!.x < coin!.x + coin!.width && coin!.y < link!.y + link!.height && link!.y < coin!.y + coin!.height;
    expect(meets).toBe(false);
    // The greeting comes on the first screen too, and lies on no link or button but its own.
    const greeting = page.locator("[data-talk-greets]");
    await expect(greeting).toBeVisible();
    await expect.poll(() => greeting.evaluate((el) => el.getAnimations().length)).toBe(0);
    const covered = await greeting.evaluate((el) => {
      const g = el.getBoundingClientRect();
      const button = document.getElementById("talk-button")!;
      return [...document.querySelectorAll("a, button")]
        .filter((other) => other !== button && !button.contains(other))
        .filter((other) => {
          const b = other.getBoundingClientRect();
          return b.width > 0 && b.left < g.right && g.left < b.right && b.top < g.bottom && g.top < b.bottom;
        })
        .map((other) => (other.textContent ?? "").trim());
    });
    expect(covered).toEqual([]);

    await page.goto("/practice");
    await page.waitForLoadState("networkidle");
    await expect(page.locator("[data-talk], #talk-button")).toHaveCount(0);
  });

  test("on a short phone in Tagalog, where the coin would lie on the start button, it waits until the page has been scrolled past it (plan 032)", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.addInitScript(() => {
      localStorage.setItem("rizalai.lang", "tl");
      localStorage.setItem("rizalai.talk.met", "1");
    });
    await page.goto("/");
    await expect(page.locator('[data-talk="place"]')).toBeAttached();
    const start = page.getByRole("link", { name: "Simulan ang pagbasa" }).first();
    await expect(start).toBeInViewport();
    // Where the coin would rest is on the start button here.
    const lies = () =>
      page.evaluate(() => {
        const at = document.querySelector('[data-talk="place"]')!.getBoundingClientRect();
        return [...document.querySelectorAll("[data-talk-waits]")].some((el) => {
          const b = el.getBoundingClientRect();
          return b.left < at.right && at.left < b.right && b.top < at.bottom && at.top < b.bottom;
        });
      });
    expect(await lies()).toBe(true);
    await expect(page.locator("#talk-button")).toHaveCount(0);
    // A little way down, with the start button still on screen, the place is clear and the coin is there.
    await page.evaluate(() => window.scrollTo(0, 140));
    await expect(roundButton(page)).toBeVisible();
    expect(await lies()).toBe(false);
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(page.locator("#talk-button")).toHaveCount(0);
  });

  for (const [lang, words] of [
    ["en", "Talk to me"],
    ["tl", "Kausapin mo ako"],
  ] as const) {
    test(`${lang}: is greeted beside the round button, on a screen 320 wide, and the greeting covers no part of the coin and does not widen the page (plan 029)`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 568 });
      await page.addInitScript((chosen) => localStorage.setItem("rizalai.lang", chosen), lang);
      await page.goto("/works");
      const greeting = page.locator("[data-talk-greets]");
      await expect(greeting).toBeVisible();
      await expect(greeting).toHaveText(words);
      // Let it slide to its place before it is measured.
      await expect.poll(() => greeting.evaluate((el) => el.getAnimations().length)).toBe(0);
      const [said, coin] = [await greeting.boundingBox(), await roundButton(page).boundingBox()];
      expect(said!.x).toBeGreaterThanOrEqual(8);
      expect(said!.x + said!.width).toBeLessThanOrEqual(coin!.x);
      expect(said!.y).toBeGreaterThanOrEqual(coin!.y);
      expect(said!.y + said!.height).toBeLessThanOrEqual(coin!.y + coin!.height);
      // The button is still the coin's 56px, with its own name, and the page is no wider than the screen.
      expect([coin!.width, coin!.height]).toEqual([56, 56]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    });
  }

  test("a tap on the greeting opens the chat, and the greeting does not come again on this device (plan 029)", async ({ page }) => {
    await page.goto("/works");
    const greeting = page.locator("[data-talk-greets]");
    await expect(greeting).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem("rizalai.talk.met"))).toBeNull();
    await greeting.tap();
    await expect(sheet(page)).toBeVisible();
    await expect(greeting).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem("rizalai.talk.met"))).toBe("1");

    await sheet(page).getByRole("button", { name: "Close the chat" }).tap();
    await page.reload();
    await expect(roundButton(page)).toBeVisible();
    // Longer than the greeting waits before it comes (1.2s).
    await page.waitForTimeout(1800);
    await expect(greeting).toHaveCount(0);
  });

  test("Piso's coin is beside the window's title and beside its answer, and moves while it answers; with reduced motion it is still (plan 029)", async ({ page }) => {
    const loaded = (img: HTMLImageElement) => img.complete && img.naturalWidth;
    const moves = (el: Element) => getComputedStyle(el).animationName;
    for (const reduced of [false, true]) {
      await page.emulateMedia({ reducedMotion: reduced ? "reduce" : "no-preference" });
      await page.goto("/works");
      await roundButton(page).tap();
      await expect(sheet(page)).toBeVisible();
      const atTitle = sheet(page).getByRole("heading", { name: "Talk to Piso" }).locator("xpath=preceding-sibling::*[@data-piso]");
      await expect(atTitle).toBeVisible();
      await expect.poll(() => atTitle.locator("img").evaluate(loaded)).toBeGreaterThan(0);
      expect((await atTitle.boundingBox())!.width).toBe(28);

      await sheet(page).getByRole("textbox", { name: "Your question" }).fill("Who was Capitan Tiago?");
      await sheet(page).getByRole("button", { name: "Send" }).tap();
      const writing = sheet(page).locator('[data-says="piso"][data-state="writing"] [data-piso]');
      await expect(writing).toBeVisible();
      expect(await writing.evaluate(moves)).toBe(reduced ? "none" : "piso-talks");
      const answered = sheet(page).locator('[data-says="piso"][data-state="answered"] [data-piso]');
      await expect(answered).toBeVisible();
      expect(await answered.evaluate(moves)).toBe(reduced ? "none" : "piso-says");
      await expect.poll(() => answered.locator("img").evaluate(loaded)).toBeGreaterThan(0);
      // The reader's own entry has no coin.
      await expect(sheet(page).locator('[data-says="you"] [data-piso]')).toHaveCount(0);
    }
  });

  test("is invited to the chat by the front page's Talk band, whose button leads to the chat on the Talk page (plan 031)", async ({ page }) => {
    await page.goto("/");
    const band = page.getByRole("region", { name: "Talk to Piso" });
    const invite = band.getByRole("link", { name: "Talk to me" });
    await invite.scrollIntoViewIfNeeded();
    await expect(invite).toBeVisible();
    await expect(band.getByText("Coming later")).toHaveCount(0);
    // A button a finger can hit, with Piso's coin in it, loaded.
    expect((await invite.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await expect.poll(() => invite.locator("img").evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBeGreaterThan(0);
    // Its words read on the navy band: light on dark.
    const [ink, ground] = await invite.evaluate((el) => {
      const light = (color: string) => {
        const probe = document.createElement("canvas").getContext("2d")!;
        probe.fillStyle = color;
        probe.fillRect(0, 0, 1, 1);
        const [r, g, b] = probe.getImageData(0, 0, 1, 1).data;
        return (r + g + b) / 3;
      };
      return [light(getComputedStyle(el).color), light(getComputedStyle(el.closest("section")!).backgroundColor)];
    });
    expect(ink - ground).toBeGreaterThan(120);

    await invite.tap();
    await expect(page).toHaveURL(/\/talk$/);
    await expect(page.getByRole("textbox", { name: "Your question" })).toBeVisible();
  });

  test("can hide the chat on this device with ?talk=off, which stays hidden until ?talk=on", async ({ page }) => {
    await page.goto("/works?talk=off");
    await page.waitForLoadState("networkidle");
    await expect(page.locator("[data-talk], #talk-button")).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem("rizalai.talk"))).toBe("off");
    await page.goto("/life");
    await page.waitForLoadState("networkidle");
    await expect(page.locator("[data-talk], #talk-button")).toHaveCount(0);
    await page.goto("/life?talk=on");
    await expect(roundButton(page)).toBeVisible();
  });
});

test("a tap flips the coin once and the sheet opens when the flip has ended; with reduced motion there is no flip (plan 028)", async ({ page }) => {
  // Notes each animation started on the coin and the moment the sheet opens, on the page's own clock.
  await page.addInitScript(() => {
    const seen = { flips: [] as { at: number; duration: unknown; turns: string[] }[], opened: 0 };
    Object.assign(window, { __flip: seen });
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (this: Element, frames: Keyframe[], options?: KeyframeAnimationOptions | number) {
      if (this.matches("#talk-button [data-piso]")) {
        seen.flips.push({ at: performance.now(), duration: typeof options === "object" ? options.duration : options, turns: frames.map((f) => String(f.transform)) });
      }
      return animate.call(this, frames, options);
    } as typeof animate;
    // The round button says "expanded" from the moment the window is open.
    new MutationObserver(() => {
      if (!seen.opened && document.querySelector('#talk-button[aria-expanded="true"]')) seen.opened = performance.now();
      // The document itself is watched: this script runs before the page has its first element.
    }).observe(document, { attributes: true, attributeFilter: ["aria-expanded"], subtree: true });
  });
  const seen = () => page.evaluate(() => (window as unknown as { __flip: { flips: { at: number; duration: unknown; turns: string[] }[]; opened: number } }).__flip);

  await turnOn(page);
  await roundButton(page).tap();
  await expect(sheet(page)).toBeVisible();
  const first = await seen();
  expect(first.flips).toHaveLength(1);
  expect(first.flips[0].duration).toBe(360);
  expect(first.opened, "the moment of opening was seen").toBeGreaterThan(0);
  // To the edge and back from the other edge: the face is never shown from behind.
  expect(first.flips[0].turns.map((t) => /rotateY\((-?\d+)deg\)/.exec(t)![1])).toEqual(["0", "90", "-90", "0"]);
  // The sheet waited for the flip (a little slack for the clock), and not much longer.
  expect(first.opened - first.flips[0].at).toBeGreaterThanOrEqual(340);
  expect(first.opened - first.flips[0].at).toBeLessThan(1000);
  // The coin is left as it was: no transform stays on it.
  await expect.poll(() => page.locator("#talk-button [data-piso]").evaluate((el) => [el.getAnimations().length, getComputedStyle(el).transform])).toEqual([0, "none"]);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await roundButton(page).tap();
  await expect(sheet(page)).toBeVisible();
  expect((await seen()).flips).toHaveLength(0);
});

test("on a device that hid the chat, ?talk=on brings it back, it stays on, and ?talk=off hides it again", async ({ page }) => {
  await page.goto("/works");
  await page.waitForLoadState("networkidle");
  await expect(page.locator("#talk-button")).toHaveCount(0);

  // A link passed on in a chat app arrives with words of the app's own around ours.
  await page.goto("/works?fbclid=IwAR0abc&talk=on&utm_source=messenger#works");
  await expect(roundButton(page)).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("rizalai.talk"))).toBe("on");

  // On a page reached by a link, after a reload, and on a page opened by its address.
  await page.getByRole("navigation", { name: "Site menu" }).getByRole("link", { name: "Quiz" }).click();
  await expect(page).toHaveURL(/\/quiz$/);
  await expect(roundButton(page)).toBeVisible();
  await page.reload();
  await expect(roundButton(page)).toBeVisible();
  await page.goto("/life");
  await expect(roundButton(page)).toBeVisible();

  await page.goto("/contact?talk=off");
  await page.waitForLoadState("networkidle");
  await expect(page.locator("#talk-button")).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("rizalai.talk"))).toBe("off");
  await page.goto("/works");
  await page.waitForLoadState("networkidle");
  await expect(page.locator("[data-talk], #talk-button")).toHaveCount(0);
});

test("hidden, a page holds nothing of the chat and asks for none of its files; on, it asks for them", async ({ page }) => {
  const asked: string[] = [];
  const coins: string[] = [];
  page.on("request", (request) => {
    if (CHAT_FILE.test(request.url())) asked.push(request.url());
    if (new URL(request.url()).pathname.startsWith("/piso/")) coins.push(new URL(request.url()).pathname);
  });
  for (const path of [...PAGES, "/talk", "/practice"]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    expect(await page.locator("[data-talk], #talk-button, [role=dialog]").count(), path).toBe(0);
  }
  expect(await chatParts(page, asked)).toEqual([]);
  // Nor for the coin's photograph (D52).
  expect(coins).toEqual([]);

  await page.goto("/works?talk=on");
  await expect(roundButton(page)).toBeVisible();
  // The photograph arrives and is drawn: one file, the one for this screen's density, and the button is filled by it.
  const photo = roundButton(page).locator("img");
  await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBeGreaterThan(0);
  expect([...new Set(coins)]).toHaveLength(1);
  expect(coins[0]).toMatch(/^\/piso\/coin-(56|112|168)\.webp$/);
  expect(await photo.evaluate((img) => [img.getBoundingClientRect().width, img.getBoundingClientRect().height])).toEqual([56, 56]);
  // The Talk page's chat is a file of its own, asked for only on that page.
  await expect.poll(() => chatParts(page, asked)).toEqual(["TalkButton", "TalkWindow"]);
  await page.goto("/talk");
  await expect(page.getByRole("log", { name: "Conversation" })).toBeVisible();
  expect(await chatParts(page, asked)).toEqual(["TalkButton", "TalkPageChat", "TalkWindow"]);
});

for (const [width, height] of SIZES) {
  test(`${width}x${height}: at every scroll stop the button keeps clear of the start bar and the foot menu`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width, height });
    // Reduced motion: the bands do not slide in, so every link is measured where it rests.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await turnOn(page);
    for (const lang of ["en", "tl"] as const) {
      await page.evaluate((choice) => localStorage.setItem("rizalai.lang", choice), lang);
      for (const path of PAGES) {
        await page.goto(path);
        await expect(page.locator('[data-talk="strip"]')).toBeAttached();
        if (path === "/chapters") await expect(page.locator("main .rule-double-top.sticky")).toBeVisible();
        await expect(page.getByRole("contentinfo")).toBeAttached();
        const { wrong, seen } = await walk(page);
        const where = `${lang} ${path} at ${width}x${height}`;
        expect(wrong, where).toEqual([]);
        expect(seen.withButton, where).toBeGreaterThan(0);
        // Off the front page the button is at every stop. On the front page it is away only where it would lie
        // on a link of the first screen, which the walk has checked both ways at every stop.
        if (path !== "/") expect(seen.withoutButton, where).toBe(0);
        // At the page's end the button rests exactly 16px above what is under it.
        if (path === "/chapters") expect(Math.min(...seen.barGap), where).toBe(16);
        else expect(Math.min(...seen.footGap), where).toBe(16);
        expect(new Set(seen.fromRight), where).toEqual(new Set([16]));
      }
    }
  });
}

test("with a phone's safe area the button keeps clear of the home indicator and rides on the taller bar", async ({ page, context }) => {
  // Chromium can pretend to have an iPhone's safe area; the insets are an experimental command, so skip if it is gone.
  const cdp = await context.newCDPSession(page);
  const canInset = await cdp.send("Emulation.setSafeAreaInsetsOverride" as never, { insets: { bottom: 34 } } as never).then(
    () => true,
    () => false,
  );
  test.skip(!canInset, "this Chromium cannot emulate a safe area");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await turnOn(page, "/works");
  await expect(roundButton(page)).toBeVisible();
  const measure = () =>
    page.evaluate(() => {
      const b = document.getElementById("talk-button")!.getBoundingClientRect();
      const bar = document.querySelector("main .rule-double-top.sticky")?.getBoundingClientRect();
      const foot = document.querySelector("footer")!.getBoundingClientRect();
      return { fromFoot: Math.round(window.innerHeight - b.bottom), barHeight: bar ? Math.round(bar.height) : null, barGap: bar ? Math.round(bar.top - b.bottom) : null, footGap: Math.round(foot.top - b.bottom) };
    });
  // While it sticks, the button's foot is the safe area above the screen's edge, not 16px.
  expect((await measure()).fromFoot).toBe(34);
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  expect((await measure()).footGap).toBe(16);

  await page.goto("/chapters");
  await expect(page.locator("main .rule-double-top.sticky")).toBeVisible();
  await expect(roundButton(page)).toBeVisible();
  const { wrong, seen } = await walk(page);
  expect(wrong).toEqual([]);
  // The bar is 18px taller with the safe area (101px, not 83px), and the button is still 16px above it at every stop.
  expect((await measure()).barHeight).toBe(101);
  expect(new Set(seen.barGap)).toEqual(new Set([16]));
});

test("a link that lies beside the button at the foot of the screen can be pressed", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await turnOn(page, "/works");
  const button = roundButton(page);
  await expect(button).toBeVisible();
  const link = page.getByRole("link", { name: "See all the chapters" });
  // Bring the link level with the button: it is then in the band a full-width row would have covered.
  await page.evaluate(() => {
    const b = document.getElementById("talk-button")!.getBoundingClientRect();
    const l = [...document.querySelectorAll("main a")].find((a) => a.getAttribute("href") === "/chapters")!.getBoundingClientRect();
    window.scrollBy(0, l.top + l.height / 2 - (b.top + b.height / 2));
  });
  const [b, l] = [(await button.boundingBox())!, (await link.boundingBox())!];
  expect(Math.abs(l.y + l.height / 2 - (b.y + b.height / 2))).toBeLessThan(2);
  expect(l.x + l.width).toBeLessThan(b.x);
  // Nothing of the chat lies over the link, or anywhere in the band beside the button.
  const over = await page.evaluate(
    ({ x, y, left }) => [document.elementFromPoint(x, y), document.elementFromPoint(left, y)].map((el) => Boolean(el?.closest("[data-talk], #talk-button"))),
    { x: l.x + l.width / 2, y: l.y + l.height / 2, left: b.x - 8 },
  );
  expect(over).toEqual([false, false]);
  await page.touchscreen.tap(l.x + l.width / 2, l.y + l.height / 2);
  await expect(page).toHaveURL(/\/chapters$/);
});

test("a tap opens the sheet, which holds the page behind it, and four ways close it", async ({ page, context }) => {
  await turnOn(page, "/life");
  const button = roundButton(page);
  await page.evaluate(() => window.scrollTo(0, 600));
  await button.tap();
  const dialog = sheet(page);
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAttribute("data-form", "sheet");
  // Opened by touch: the focus is on the sheet itself, so the phone's keyboard stays down.
  await expect(dialog).toBeFocused();
  await expect(dialog.getByRole("textbox", { name: "Your question" })).not.toBeFocused();
  await expect(dialog).toHaveAccessibleDescription(/^Piso is an AI character that speaks as Rizal\./);
  await expect(dialog.getByText("Test version: every answer here is a sample.")).toBeVisible();

  // It rises from the foot of the screen (200ms), and rests there as wide as the screen.
  const viewport = page.viewportSize()!;
  const foot = async () => {
    const box = (await dialog.boundingBox())!;
    return Math.round(box.y + box.height);
  };
  await expect.poll(foot).toBe(viewport.height);
  const box = (await dialog.boundingBox())!;
  expect(Math.round(box.width)).toBe(viewport.width);
  expect(box.y).toBeGreaterThan(0);

  // The page behind: hidden from screen readers, and a wheel or a drag over it does not move it.
  expect(await page.locator("[data-app-column]").evaluate((el) => Boolean(el.closest("[aria-hidden=true], [inert]")))).toBe(true);
  const before = await page.evaluate(() => window.scrollY);
  await page.mouse.move(viewport.width / 2, 40);
  await page.mouse.wheel(0, 400);
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => window.scrollY)).toBe(before);
  await expect(page.getByRole("link", { name: "Home" })).toHaveCount(0);

  // Escape.
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(button).toBeFocused();
  expect(await page.locator("[data-app-column]").evaluate((el) => Boolean(el.closest("[aria-hidden=true], [inert]")))).toBe(false);

  // The close button, 44px for a thumb.
  await button.tap();
  const close = dialog.getByRole("button", { name: "Close the chat" });
  const closeBox = (await close.boundingBox())!;
  expect(Math.round(closeBox.width)).toBeGreaterThanOrEqual(44);
  expect(Math.round(closeBox.height)).toBeGreaterThanOrEqual(44);
  await close.tap();
  await expect(dialog).toHaveCount(0);
  await expect(button).toBeFocused();

  // A press outside, on the dimmed page above the sheet.
  await button.tap();
  await expect.poll(foot).toBe(viewport.height);
  await page.touchscreen.tap(viewport.width / 2, 30);
  await expect(dialog).toHaveCount(0);
  await expect(button).toBeFocused();

  // A drag down on the sheet's head. A short one lets it spring back; a long one closes it.
  await button.tap();
  await expect.poll(foot).toBe(viewport.height);
  const cdp = await context.newCDPSession(page);
  const drag = async (from: number, to: number) => {
    const x = viewport.width / 2;
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y: from }] });
    for (let step = 1; step <= 8; step++) {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: from + ((to - from) * step) / 8 }] });
      await page.waitForTimeout(16);
    }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  };
  await drag(box.y + 24, box.y + 64);
  await expect.poll(foot).toBe(viewport.height);
  await expect(dialog).toBeVisible();
  await drag(box.y + 24, box.y + 380);
  await expect(dialog).toHaveCount(0);
  await expect(button).toBeFocused();
  expect(await page.evaluate(() => window.scrollY)).toBe(before);
});

/** The colors on screen 3px, 5px and 10px outside the button's edge: the gold line, the navy around it, and what is behind. */
async function ring(page: Page) {
  const button = roundButton(page);
  await button.focus();
  expect(await button.evaluate((el) => el.matches(":focus-visible"))).toBe(true);
  const box = (await button.boundingBox())!;
  const pad = 12;
  const shot = await page.screenshot({ clip: { x: box.x - pad, y: box.y - pad, width: box.width + 2 * pad, height: box.height + 2 * pad } });
  return page.evaluate(
    async ({ data, size, pad }) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.width;
      canvas.height = image.height;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(image, 0, 0);
      const scale = image.width / (size + 2 * pad);
      // Straight up from the center: nothing of the page's text is that close above the button in these shots.
      const at = (outside: number) => [...ctx.getImageData(Math.round(image.width / 2), Math.round((pad - outside) * scale), 1, 1).data].slice(0, 3);
      const light = ([r, g, b]: number[]) => {
        const [x, y, z] = [r, g, b].map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
        return 0.2126 * x + 0.7152 * y + 0.0722 * z;
      };
      const contrast = (a: number[], b: number[]) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05);
      const [gold, navy, behind] = [at(3), at(5), at(10)];
      return { gold: contrast(gold, behind), navy: contrast(navy, behind), tones: contrast(gold, navy) };
    },
    { data: shot.toString("base64"), size: box.width, pad },
  );
}

for (const scheme of ["light", "dark"] as const) {
  test(`${scheme} theme: the focused button's ring shows over a navy band and over paper`, async ({ page }) => {
    // Measured on the picture of the screen: a ring counts as seen at 3 to 1 against what is behind it (WCAG 1.4.11).
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
    // The life page opens on a navy band, and the button floats over it.
    await turnOn(page, "/life");
    await expect(roundButton(page)).toBeVisible();
    const overNavy = await ring(page);
    expect(overNavy.gold, "the gold line against the navy band").toBeGreaterThanOrEqual(3);
    expect(overNavy.tones, "the two tones against each other").toBeGreaterThanOrEqual(3);

    // The works page is paper from top to end.
    await page.goto("/works");
    await expect(roundButton(page)).toBeVisible();
    const overPaper = await ring(page);
    expect(Math.max(overPaper.gold, overPaper.navy), "one of the two tones against the paper").toBeGreaterThanOrEqual(3);
    if (scheme === "light") expect(overPaper.navy, "the navy against light paper").toBeGreaterThanOrEqual(3);
  });
}

for (const part of ["TalkWindow", "TalkButton"] as const) {
  test(`a file of the chat that fails to load (${part}) leaves the page whole, with no button`, async ({ page }) => {
    let refused = 0;
    await page.route(new RegExp(part), (route) => {
      refused += 1;
      return route.abort();
    });
    await page.goto("/works?talk=on");
    await page.waitForLoadState("networkidle");
    expect(refused).toBeGreaterThan(0);
    await expect(page.locator("#talk-button, [data-talk]")).toHaveCount(0);
    // The page is all there and works: its title, its content, and a link of the foot menu.
    await expect(page.getByRole("heading", { level: 1, name: "The novels" })).toBeVisible();
    await expect(page.getByRole("article", { name: "Noli Me Tángere" })).toBeVisible();
    await page.getByRole("navigation", { name: "Site menu" }).getByRole("link", { name: "Contact" }).click();
    await expect(page).toHaveURL(/\/contact$/);
    await expect(page.getByRole("heading", { level: 1, name: "Contact" })).toBeVisible();
    await expect(page.locator("#talk-button")).toHaveCount(0);
  });
}

test("the sheet closes when the page changes", async ({ page }) => {
  await turnOn(page, "/works");
  await page.getByRole("navigation", { name: "Site menu" }).getByRole("link", { name: "Quiz" }).click();
  await expect(page).toHaveURL(/\/quiz$/);
  await roundButton(page).tap();
  await expect(sheet(page)).toBeVisible();
  // The sheet covers the page, so the only way to another page is the browser's own Back.
  await page.goBack();
  await expect(page).toHaveURL(/\/works/);
  await expect(sheet(page)).toHaveCount(0);
  // The page behind is usable again, and its button opens the sheet again.
  expect(await page.locator("[data-app-column]").evaluate((el) => Boolean(el.closest("[aria-hidden=true], [inert]")))).toBe(false);
  await expect(roundButton(page)).toHaveAttribute("aria-expanded", "false");
  await roundButton(page).tap();
  await expect(sheet(page)).toBeVisible();
});

test("there is no button inside a lesson, in practice or on the Talk page", async ({ page }) => {
  await turnOn(page, "/chapters");
  await expect(roundButton(page)).toBeVisible();
  await page.getByRole("link", { name: "Start reading" }).click();
  await expect(page).toHaveURL(/\/lesson\//);
  await expect(page.getByText("May hapunan sa bahay ni Kapitan Tiago.")).toBeVisible();
  await expect(page.locator("#talk-button, [data-talk]")).toHaveCount(0);
  for (const path of ["/practice", "/talk"]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    await expect(page.locator("#talk-button, [data-talk]"), path).toHaveCount(0);
  }
  // The Talk page needs no button: with the chat on, the chat is in the page.
  await expect(page.getByRole("log", { name: "Conversation" })).toBeVisible();
});

/**
 * Where the open sheet's parts are, with `keyboard` px at the foot of the screen taken by a keyboard:
 * whether each is wholly in the room that is left, whether the AI line is whole (not cut by the
 * part that holds it), whether the stand-in's note shows, and how much height the conversation keeps.
 */
async function parts(page: Page, keyboard = 0) {
  return page.evaluate((taken) => {
    const dialog = document.querySelector('[data-talk="window"]')!;
    const label = document.getElementById("talk-label")!;
    const named: Record<string, Element> = {
      close: dialog.querySelector("button[aria-label]")!,
      label,
      box: document.getElementById("talk-box")!,
      send: dialog.querySelector('button[type="submit"]')!,
    };
    const floor = window.innerHeight - taken;
    const out: Record<string, boolean | number> = {};
    for (const [key, el] of Object.entries(named)) {
      const r = el.getBoundingClientRect();
      out[key] = r.top >= 0 && r.bottom <= floor + 0.5 && r.left >= 0 && r.right <= window.innerWidth + 0.5;
    }
    const log = dialog.querySelector('[role="log"]')!;
    const holder = label.parentElement!;
    const note = label.nextElementSibling!;
    out.labelWhole = holder.scrollHeight <= holder.clientHeight && label.getBoundingClientRect().bottom <= log.getBoundingClientRect().top + 0.5;
    out.noteShows = note.getBoundingClientRect().height > 2;
    out.noteKept = getComputedStyle(note).display !== "none" && getComputedStyle(note).visibility !== "hidden" && (note.textContent ?? "").length > 10;
    out.log = Math.round(log.getBoundingClientRect().height);
    out.logScrolls = ["auto", "scroll"].includes(getComputedStyle(log).overflowY);
    out.formFoot = Math.round(floor - dialog.querySelector("form")!.getBoundingClientRect().bottom);
    out.boxText = parseFloat(getComputedStyle(named.box).fontSize);
    out.sideways = document.documentElement.scrollWidth - document.documentElement.clientWidth;
    return out;
  }, keyboard);
}

/** Opens the sheet in a window of the given size and language, and waits until it rests. */
async function openSheet(page: Page, width: number, height: number, lang: "en" | "tl") {
  await page.setViewportSize({ width, height });
  await turnOn(page, "/works");
  await page.evaluate((choice) => localStorage.setItem("rizalai.lang", choice), lang);
  await page.reload();
  await roundButton(page).tap();
  const dialog = page.locator('[data-talk="window"]');
  await expect(dialog).toBeVisible();
  await expect.poll(async () => Math.round((await dialog.boundingBox())!.y + (await dialog.boundingBox())!.height)).toBe(height);
}

for (const lang of ["en", "tl"] as const) {
  test(`${lang}: in a window 320 by 256 the sheet keeps the close button, the text box and Send in view`, async ({ page }) => {
    await openSheet(page, 320, 256, lang);
    const seen = await parts(page);
    expect(seen).toMatchObject({ close: true, label: true, labelWhole: true, box: true, send: true, logScrolls: true, sideways: 0 });
    // The conversation is the part that gives way, and it keeps room for a line or two.
    expect(seen.log).toBeGreaterThanOrEqual(64);
    expect(seen.boxText).toBeGreaterThanOrEqual(16);
    // In a window this short the stand-in's note steps aside for the conversation, and a screen reader still has it.
    expect(seen).toMatchObject({ noteShows: false, noteKept: true });
  });

  // No test here can raise a phone's keyboard. These set what Base UI's keyboard provider sets when one shows
  // (--drawer-keyboard-inset on the sheet's layer) and measure the layout's half of the behavior: an iPhone 8
  // (375 by 667 with a keyboard of 336px) and the smallest phone the site supports (320 by 460, 260px).
  for (const [width, height, keyboard, least] of [
    [375, 667, 336, 96],
    [320, 460, 260, 16],
  ] as const) {
    test(`${lang}: ${width} by ${height} with a keyboard of ${keyboard}px: the close button, the whole AI line, the text box and Send stay in view`, async ({ page }) => {
      await openSheet(page, width, height, lang);
      const before = await parts(page);
      expect(before).toMatchObject({ close: true, label: true, labelWhole: true, box: true, send: true, noteShows: true, sideways: 0 });

      await page.locator('[data-talk="viewport"]').evaluate((el, px) => (el as HTMLElement).style.setProperty("--drawer-keyboard-inset", `${px}px`), keyboard);
      // The sheet grows to the top of the screen and its foot is padded by the keyboard's height: wait for the form to rest on the keyboard.
      await expect.poll(async () => (await parts(page, keyboard)).formFoot).toBe(0);
      const seen = await parts(page, keyboard);
      expect(seen).toMatchObject({ close: true, label: true, labelWhole: true, box: true, send: true, noteKept: true, sideways: 0 });
      expect(seen.log).toBeGreaterThanOrEqual(least);
      expect(seen.boxText).toBeGreaterThanOrEqual(16);
    });
  }
}

/** The open sheet's parts a conversation needs. */
function talkIn(page: Page) {
  const dialog = sheet(page);
  return {
    dialog,
    log: dialog.getByRole("log", { name: "Conversation" }),
    box: dialog.getByRole("textbox", { name: "Your question" }),
    send: dialog.getByRole("button", { name: "Send" }),
  };
}

/** Opens the sheet on /works with the chat on, and waits until it rests at the foot of the screen. */
async function openTalk(page: Page) {
  await turnOn(page, "/works");
  await roundButton(page).tap();
  const parts = talkIn(page);
  await expect(parts.dialog).toBeVisible();
  const height = page.viewportSize()!.height;
  await expect.poll(async () => Math.round((await parts.dialog.boundingBox())!.y + (await parts.dialog.boundingBox())!.height)).toBe(height);
  return parts;
}

/** Types a question and sends it with the Send button, as a phone does. */
async function say(page: Page, text: string) {
  const { box, send } = talkIn(page);
  await box.fill(text);
  await send.tap();
}

/** From now on, every entry that enters the conversation is written down, in order, as "who: state or words". */
async function watchEntries(page: Page) {
  await page.getByRole("log", { name: "Conversation" }).evaluate((log) => {
    const seen: string[] = [];
    (window as unknown as { seenEntries: string[] }).seenEntries = seen;
    new MutationObserver((changes) => {
      for (const change of changes) {
        for (const node of change.addedNodes) {
          if (!(node instanceof HTMLElement) || node.parentElement !== log) continue;
          seen.push(node.dataset.says === "you" ? `you: ${node.lastElementChild!.textContent}` : `piso: ${node.dataset.state}`);
        }
      }
    }).observe(log, { childList: true });
  });
  return () => page.evaluate(() => (window as unknown as { seenEntries: string[] }).seenEntries);
}

const QUOTE = "su casa, como su país, no cerraba las puertas á nadie, como no fuese al comercio ó á toda idea nueva ó atrevida";

test("in the sheet, a question sent with Send shows at once, then Writing an answer, then the answer with its quote marked and its source named", async ({ page }) => {
  const { dialog, log, box, send } = await openTalk(page);
  await expect(log).toBeEmpty();
  await expect(dialog.getByText("Ask Piso about Rizal's life, his travels or his two novels.")).toBeVisible();
  // With nothing typed, Send says it is unavailable, and a tap on it sends nothing.
  await expect(send).toHaveAttribute("aria-disabled", "true");
  // force: Playwright will not press a control that says it is unavailable, and a finger will.
  await send.tap({ force: true });
  await expect(log).toBeEmpty();

  const seen = await watchEntries(page);
  await box.tap();
  await expect(box).toBeFocused();
  // A touch keyboard: Enter makes a new line and sends nothing, and the key says so.
  await expect(box).toHaveAttribute("enterkeyhint", "enter");
  await box.fill("A first line");
  await box.press("Enter");
  await expect(box).toHaveValue("A first line\n");
  await expect(log).toBeEmpty();
  await box.fill("Who was Capitan Tiago?");
  await expect(send).not.toHaveAttribute("aria-disabled");
  await send.tap();
  // At once: the question, and that an answer is being written. The box is empty and still has the focus,
  // so the phone's keyboard stays up.
  await expect(log.locator('[data-says="you"]')).toHaveText("YouWho was Capitan Tiago?");
  await expect(log.getByText("Writing an answer")).toBeVisible();
  await expect(box).toHaveValue("");
  await expect(box).toBeFocused();
  await expect(dialog.getByText("Ask Piso about Rizal's life, his travels or his two novels.")).toHaveCount(0);

  // The answer follows, whole, as one new entry that starts with who speaks.
  const answer = log.locator('[data-says="piso"][data-state="answered"]');
  await expect(answer).toBeVisible();
  await expect(log.getByText("Writing an answer")).toHaveCount(0);
  expect(await seen()).toEqual(["you: Who was Capitan Tiago?", "piso: writing", "piso: answered"]);
  await expect(answer.locator("p").first()).toHaveText("Piso, AI as Rizal");
  await expect(answer).toContainText("This is a sample answer, written to try out the chat.");

  // The quote is marked, in Spanish, between words only a screen reader speaks, with its source beside it.
  const mark = answer.locator("mark");
  await expect(mark).toHaveText(QUOTE);
  await expect(mark).toHaveAttribute("lang", "es");
  expect(await mark.evaluate((el) => getComputedStyle(el).backgroundColor !== getComputedStyle(el.parentElement!.parentElement!).backgroundColor)).toBe(true);
  await expect(answer.locator("cite").first()).toHaveText("Noli Me Tángere, chapter 1, in the Spanish of 1887");
  await expect(answer.locator("cite").first()).toBeVisible();
  const spoken = await mark.evaluate((el) => [el.previousElementSibling!, el.nextElementSibling!].map((word) => `${word.textContent!.trim()} ${word.getBoundingClientRect().width <= 1}`));
  expect(spoken).toEqual(["Rizal's own words begin. true", "Rizal's own words end. true"]);
  await expect(box).toBeFocused();

  // Where this comes from: the passage opens under its button and is brought into view.
  const sources = answer.getByRole("button", { name: "Where this comes from" });
  await expect(sources).toHaveAttribute("aria-expanded", "false");
  await sources.tap();
  await expect(sources).toHaveAttribute("aria-expanded", "true");
  const passage = answer.getByText(/^A fines de Octubre, don Santiago de los Santos/);
  await expect(passage).toHaveAttribute("lang", "es");
  await expect(answer.locator("li cite")).toHaveText("Noli Me Tángere, chapter 1, in the Spanish of 1887");
  // All of it: the button that was pressed, the passage, and the source under it, which is the list's end.
  await expect(sources).toBeInViewport({ ratio: 1 });
  await expect(passage).toBeInViewport({ ratio: 1 });
  await expect(answer.locator("li cite")).toBeInViewport({ ratio: 1 });
  // Nothing in the sheet pushes the page sideways, and the hidden words do not stretch the conversation.
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  expect(await log.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
});

test("a question with the word spoiler gets a warning first, and the answer only after agreeing", async ({ page }) => {
  const { log, box } = await openTalk(page);
  await say(page, "Is there a spoiler in this?");
  await expect(log.getByText("The answer tells what happens in a chapter you have not read yet.")).toBeVisible();
  await expect(log.locator("mark")).toHaveCount(0);
  await expect(log.locator('[data-state="answered"]')).toHaveCount(0);

  // Declined: no answer, and the chat says so.
  await log.getByRole("button", { name: "Do not show it" }).tap();
  await expect(log.getByText("The answer was not shown.")).toBeVisible();
  await expect(box).toBeFocused();
  await expect(log.locator("mark")).toHaveCount(0);

  // Agreed: the answer comes, in the same place, and the focus is in the text box all the way.
  await say(page, "One more spoiler, please");
  const show = log.getByRole("button", { name: "Show the answer" });
  await expect(show).toBeVisible();
  await show.tap();
  await expect(box).toBeFocused();
  await expect(log.locator("mark")).toHaveText(QUOTE);
  await expect(log.getByRole("button", { name: "Show the answer" })).toHaveCount(0);
  await expect(box).toBeFocused();
  expect(await log.locator("[data-says]").evaluateAll((entries) => entries.map((entry) => `${(entry as HTMLElement).dataset.says} ${(entry as HTMLElement).dataset.state ?? ""}`.trim()))).toEqual([
    "you",
    "piso skipped",
    "you",
    "piso answered",
  ]);
});

test("a question with the word error gets the failure line, and Try again brings the answer", async ({ page }) => {
  const { log, box } = await openTalk(page);
  await say(page, "Please give me an error");
  await expect(log.getByText("The answer did not arrive.")).toBeVisible();
  // The reader's words are not lost: the question is still in the conversation.
  await expect(log.locator('[data-says="you"]')).toHaveText("YouPlease give me an error");
  await box.fill("typed while reading the failure");
  await log.getByRole("button", { name: "Try again" }).tap();
  await expect(box).toBeFocused();
  await expect(log.getByText("Writing an answer")).toBeVisible();
  await expect(log.locator("mark")).toHaveText(QUOTE);
  await expect(log.getByText("The answer did not arrive.")).toHaveCount(0);
  await expect(log.locator('[data-says="you"]')).toHaveCount(1);
  await expect(box).toBeFocused();
  await expect(box).toHaveValue("typed while reading the failure");
});

test("the eleventh question of a visit gets resting, and the text box stays usable", async ({ page }) => {
  const { log, box, send } = await openTalk(page);
  for (let n = 1; n <= 10; n++) {
    await say(page, `Question ${n}`);
    await expect(log.locator('[data-state="answered"]')).toHaveCount(n);
  }
  await say(page, "Question 11");
  await expect(log.getByText("The chat is resting for today. It opens again tomorrow.")).toBeVisible();
  await expect(log.locator('[data-state="answered"]')).toHaveCount(10);
  await expect(log.locator('[data-state="resting"]')).toBeInViewport();
  await expect(box).toBeEnabled();
  await expect(box).toBeFocused();
  await box.fill("still here");
  await expect(box).toHaveValue("still here");
  await expect(send).not.toHaveAttribute("aria-disabled");
});

test("the conversation follows a new entry only if the reader was at its end, and always shows the reader's own question", async ({ page }) => {
  const { log, box } = await openTalk(page);
  for (let n = 1; n <= 3; n++) {
    await say(page, `Question ${n}`);
    await expect(log.locator('[data-state="answered"]')).toHaveCount(n);
  }
  const fromEnd = () => log.evaluate((el) => Math.round(el.scrollHeight - el.clientHeight - el.scrollTop));
  const top = () => log.evaluate((el) => Math.round(el.scrollTop));
  expect(await log.evaluate((el) => el.scrollHeight > el.clientHeight * 2)).toBe(true);

  // At the end: the next question and its answer are followed. The answer is taller than what the sheet
  // leaves, so it is shown from its first line, the speaker.
  await say(page, "Question 4");
  await expect(log.locator('[data-says="you"]').last()).toBeInViewport();
  const fourth = log.locator('[data-state="answered"]').nth(3);
  await expect(fourth).toBeVisible();
  await expect(fourth.locator("p").first()).toBeInViewport();

  // Scrolled up to read: the reader's own question is brought into view when it is sent...
  await log.evaluate((el) => (el.scrollTop = 0));
  await box.fill("Question 5");
  await talkIn(page).send.tap();
  await expect(log.locator('[data-says="you"]').last()).toBeInViewport();
  // ...and if the reader scrolls away while the answer is being written, the answer does not pull them back.
  await log.evaluate((el) => (el.scrollTop = 40));
  await expect(log.locator('[data-state="answered"]')).toHaveCount(5);
  expect(await top()).toBe(40);
  expect(await fromEnd()).toBeGreaterThan(200);

  // Closed and opened again, the sheet shows the latest of the conversation, not its start.
  await talkIn(page).dialog.getByRole("button", { name: "Close the chat" }).tap();
  await expect(sheet(page)).toHaveCount(0);
  await roundButton(page).tap();
  await expect(log.locator('[data-says="you"]').last()).toBeInViewport();
  await expect(log.locator('[data-says="you"]').first()).not.toBeInViewport();
});

test("on a device that hid the chat, the front page's Talk band says Coming later and has no link (plan 031)", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const band = page.getByRole("region", { name: "Talk to Piso" });
  await band.scrollIntoViewIfNeeded();
  await expect(band.getByText("Coming later")).toBeVisible();
  await expect(band.getByRole("link")).toHaveCount(0);
});

test("the Talk page shows the chat in the page, and Coming later on a device that hid the chat", async ({ page }) => {
  await page.goto("/talk");
  await page.waitForLoadState("networkidle");
  await expect(page.getByText("Coming later")).toBeVisible();
  await expect(page.getByRole("log")).toHaveCount(0);
  await expect(page.getByRole("textbox")).toHaveCount(0);

  await page.goto("/talk?talk=on");
  const log = page.getByRole("log", { name: "Conversation" });
  await expect(log).toBeVisible();
  await expect(page.getByText("Coming later")).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Talk to Piso");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(page.getByText(/^Piso is an AI character that speaks as Rizal\./)).toBeVisible();
  // One chat, in the page: no dialog, no round button.
  await expect(page.getByRole("log")).toHaveCount(1);
  await expect(page.getByRole("textbox")).toHaveCount(1);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator("#talk-button, [data-talk]")).toHaveCount(0);

  // At full size: as wide as the phone allows, and the title, the AI line, the conversation, the text box and
  // Send are all on the first screen.
  const box = page.getByRole("textbox", { name: "Your question" });
  const send = page.getByRole("button", { name: "Send" });
  const frame = (await log.locator("..").boundingBox())!;
  const viewport = page.viewportSize()!;
  expect(frame.width).toBeGreaterThanOrEqual(viewport.width - 34);
  expect(frame.height).toBeGreaterThanOrEqual(384);
  for (const part of [page.getByRole("heading", { level: 1 }), log, box, send]) await expect(part).toBeInViewport({ ratio: 1 });
  expect(await box.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(16);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);

  // A question asked in the page is answered in the page, and the conversation scrolls inside its frame.
  await box.fill("Who was Capitan Tiago?");
  await send.tap();
  await expect(log.locator("mark")).toHaveText(QUOTE);
  await expect(box).toBeFocused();
  await box.fill("And once more?");
  await send.tap();
  await expect(log.locator('[data-state="answered"]')).toHaveCount(2);
  expect(await log.evaluate((el) => el.scrollHeight > el.clientHeight && ["auto", "scroll"].includes(getComputedStyle(el).overflowY))).toBe(true);
  expect(Math.round((await log.locator("..").boundingBox())!.height)).toBe(Math.round(frame.height));
  await expect(box).toBeInViewport({ ratio: 1 });

  // Off again: the page is what it was.
  await page.goto("/talk?talk=off");
  await expect(page.getByText("Coming later")).toBeVisible();
  await expect(page.getByRole("log")).toHaveCount(0);
});

test("the page asks a phone's browser to shrink the page above its keyboard, and still lets a reader zoom (plan 032)", async ({ page }) => {
  await page.goto("/works");
  const viewport = await page.locator('meta[name="viewport"]').getAttribute("content");
  expect(viewport).toContain("interactive-widget=resizes-content");
  expect(viewport).not.toMatch(/user-scalable|maximum-scale/);
});

// With that setting, an Android phone's keyboard makes the page this much shorter. A real keyboard cannot be shown
// here, so the test gives the sheet the window a phone has left: a small and a large phone, in both languages.
for (const [width, height] of [
  [360, 330],
  [412, 480],
] as const) {
  for (const lang of ["en", "tl"] as const) {
    test(`${lang}: in a window ${width} by ${height}, what an Android phone leaves above its keyboard, the sheet's text box and Send are in view above the window's foot (plan 032)`, async ({ page }) => {
      await openSheet(page, width, height, lang);
      const dialog = page.locator('[data-talk="window"]');
      await dialog.locator("textarea").fill("Sino si Kapitan Tiago?");
      const seen = await parts(page);
      expect(seen).toMatchObject({ close: true, label: true, box: true, send: true, sideways: 0 });
      for (const part of [dialog.locator("textarea"), dialog.locator('button[type="submit"]')]) {
        const at = (await part.boundingBox())!;
        expect(at.y).toBeGreaterThanOrEqual(0);
        expect(at.y + at.height).toBeLessThanOrEqual(height);
      }
    });
  }
}

test("the coin's photograph is credited in the small print of the Contact page and the front page, and no longer in the chat (plan 032)", async ({ page }) => {
  await turnOn(page, "/contact");
  for (const path of ["/contact", "/"]) {
    await page.goto(path);
    const contact = page.getByRole("region", { name: "Contact" });
    const photo = contact.getByRole("link", { name: "Photo of the coin by John Alan Elson, cropped and brightened (opens in a new tab)" });
    await photo.scrollIntoViewIfNeeded();
    await expect(photo).toBeVisible();
    await expect(photo).toHaveAttribute("href", "https://commons.wikimedia.org/wiki/File:Philngc1pisoobv.jpg");
    await expect(contact.getByRole("link", { name: "CC BY-SA 4.0 (opens in a new tab)" })).toHaveAttribute("href", "https://creativecommons.org/licenses/by-sa/4.0/");
  }
  await page.goto("/works");
  await roundButton(page).tap();
  await expect(sheet(page)).toBeVisible();
  await expect(sheet(page).getByText(/John Alan Elson/)).toHaveCount(0);
  await expect(sheet(page).getByRole("link")).toHaveCount(0);
});

for (const lang of ["en", "tl"] as const) {
  test(`${lang}: in a window 320 by 256 with a conversation in the sheet, the close button, the text box and Send stay in view`, async ({ page }) => {
    await openSheet(page, 320, 256, lang);
    const dialog = page.locator('[data-talk="window"]');
    const log = dialog.getByRole("log");
    await dialog.locator("textarea").fill("Sino si Kapitan Tiago?");
    await dialog.locator('button[type="submit"]').tap();
    await expect(log.locator("mark")).toHaveText(QUOTE);
    // The answer is far taller than what is left of the conversation here, so it is shown from its first
    // line, the speaker, and not from its end.
    await expect(log.locator('[data-state="answered"] p').first()).toBeInViewport({ ratio: 1 });
    const seen = await parts(page);
    expect(seen).toMatchObject({ close: true, label: true, labelWhole: true, box: true, send: true, logScrolls: true, sideways: 0 });
    expect(seen.log).toBeGreaterThanOrEqual(64);
    // The conversation is the part that scrolls: it holds more than it shows, and nothing else in the sheet moved.
    expect(await log.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
    expect(await dialog.evaluate((el) => el.scrollHeight <= el.clientHeight + 1)).toBe(true);
    // Too long: the line that says why takes its room from the conversation, and the three are still in view.
    await dialog.locator("textarea").fill("a".repeat(501));
    await dialog.locator('button[type="submit"]').tap();
    await expect(dialog.locator("#talk-too-long")).not.toBeEmpty();
    await expect(dialog.locator("#talk-count")).toBeVisible();
    expect(await parts(page)).toMatchObject({ close: true, box: true, send: true, sideways: 0 });
  });
}
