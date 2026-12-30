/**
 * What the two specs of the chat's round button share (plan 023): talk.spec.ts on a phone and
 * desktop-talk.spec.ts on the wider screens.
 */
import { expect, type Page } from "@playwright/test";

/** The round button, by its name in either language. */
export const roundButton = (page: Page) => page.getByRole("button", { name: /^(Talk to Piso|Kausapin si Piso)$/ });

/** Opens an address with ?talk=on, so the chat is on in this browser from here on. The tests start with it hidden (playwright.config.ts). */
export async function turnOn(page: Page, path = "/works") {
  await page.goto(`${path}?talk=on`);
  await expect(page.locator('[data-talk="strip"]')).toBeAttached();
}

/**
 * Scrolls a page from top to end in steps of a quarter screen, with the last 160px in finer steps,
 * and measures the round button at each stop against the front page's marked links, the start bar, the foot menu, the bar at the
 * top, the page's own width (the framed card from 768 to 1279px) and the screen. Returns what went wrong, in words, and what
 * was seen, so a test can show that it measured something.
 */
export async function walk(page: Page) {
  return page.evaluate(async () => {
    const frame = () => new Promise((done) => requestAnimationFrame(() => done(null)));
    const box = (el: Element) => el.getBoundingClientRect();
    const meets = (a: DOMRect, b: DOMRect) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    const shown = (el: Element) => box(el).width > 0 && box(el).height > 0 && getComputedStyle(el).visibility !== "hidden";
    const name = (el: Element) => (el.getAttribute("aria-label") || el.textContent || el.tagName).trim().replace(/\s+/g, " ").slice(0, 40);

    const max = document.documentElement.scrollHeight - window.innerHeight;
    const stops = new Set<number>([0, max]);
    for (let y = 0; y < max; y += Math.round(window.innerHeight / 4)) stops.add(y);
    for (const back of [1, 8, 16, 40, 72, 100, 160]) stops.add(Math.max(0, max - back));

    const wrong: string[] = [];
    const seen = { stops: 0, withButton: 0, withoutButton: 0, barGap: [] as number[], footGap: [] as number[], fromRight: [] as number[], fromFoot: [] as number[], fromBand: [] as number[], underTop: [] as number[] };
    // The front page's rule (plan 032): the button is away only while it would lie on a marked link, or within 8px of one.
    const marked = [...document.querySelectorAll("[data-talk-waits]")];
    const place = document.querySelector('[data-talk="place"]');

    for (const y of [...stops].sort((a, b) => a - b)) {
      window.scrollTo(0, y);
      await frame();
      let button = document.getElementById("talk-button");
      if (marked.length > 0 && place) {
        const at = box(place);
        const near = (b: DOMRect) => b.left < at.right + 8 && at.left - 8 < b.right && b.top < at.bottom + 8 && at.top - 8 < b.bottom;
        const under = marked.filter(shown).some((el) => near(box(el)));
        // The rule is settled a frame after the scroll: wait for it.
        for (let tries = 0; tries < 40 && Boolean(button) === under; tries++) {
          await frame();
          button = document.getElementById("talk-button");
        }
        if (under && button) wrong.push(`at ${y}: the button shows though it lies on a link of the first screen`);
        if (!under && !button) wrong.push(`at ${y}: no button though no link of the first screen is where it rests`);
        // Measured from the button itself as well, not from its marker.
        if (button && marked.filter(shown).some((el) => meets(box(button!), box(el)))) wrong.push(`at ${y}: the button covers a link of the first screen`);
      }
      seen.stops += 1;
      if (!button) {
        seen.withoutButton += 1;
        continue;
      }
      seen.withButton += 1;
      if (document.querySelectorAll("#talk-button").length !== 1) wrong.push(`at ${y}: more than one button`);
      const b = box(button);
      const bar = [...document.querySelectorAll("main .rule-double-top.sticky")].find(shown);
      const foot = document.querySelector("footer")!;
      if (bar) {
        seen.barGap.push(Math.round(box(bar).top - b.bottom));
        if (meets(b, box(bar)) || box(bar).top - b.bottom < 0) wrong.push(`at ${y}: the button meets the start bar`);
      }
      if (meets(b, box(foot))) wrong.push(`at ${y}: the button meets the foot menu`);
      if (box(foot).top < window.innerHeight) seen.footGap.push(Math.round(box(foot).top - b.bottom));
      // The bar at the top stays on screen from 1280px, and the button must stay below it on a short screen.
      const top = document.querySelector("header")!;
      if (meets(b, box(top))) wrong.push(`at ${y}: the button meets the bar at the top`);
      if (getComputedStyle(top).position === "sticky") seen.underTop.push(Math.round(b.top - box(top).bottom));
      // The foot menu's band is as wide as the page: the framed card from 768 to 1279px, the whole window
      // otherwise. The button is 16px inside its right edge.
      seen.fromBand.push(Math.round(box(foot).right - b.right));
      if (b.left < box(foot).left || b.right > box(foot).right) wrong.push(`at ${y}: the button is outside the page`);
      seen.fromRight.push(Math.round(document.documentElement.clientWidth - b.right));
      seen.fromFoot.push(Math.round(window.innerHeight - b.bottom));
      if (b.top < 0 || b.bottom > window.innerHeight - 15.5 || b.right > document.documentElement.clientWidth - 15.5 || b.left < 0) {
        wrong.push(`at ${y}: the button is not 16px inside the screen (${Math.round(b.left)}, ${Math.round(b.top)}, ${Math.round(b.right)}, ${Math.round(b.bottom)})`);
      }
      if (Math.round(b.width) !== 56 || Math.round(b.height) !== 56) wrong.push(`at ${y}: the button is ${b.width} by ${b.height}`);
      if (y === max) {
        const under = [...document.querySelectorAll("a, button, input, textarea, [role=button]")].filter((el) => el !== button && shown(el) && meets(b, box(el)));
        if (under.length) wrong.push(`at the page's end the button covers: ${under.map(name).join(", ")}`);
        const over = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
        if (!over || !button.contains(over)) wrong.push("at the page's end something lies over the button");
      }
    }
    window.scrollTo(0, 0);
    return { wrong, seen, max };
  });
}
