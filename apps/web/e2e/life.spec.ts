/**
 * Rizal's full story on a phone (plan 022), against the mock API.
 * - the front page's Rizal band is titled with his full name and its button opens /life
 * - /life has one h1, the same name, and a list of its parts; each entry
 *   brings that part's title onto the screen
 * - nothing is wider than the screen, and every link in the story is a thumb's height
 * - the story ends in the start link, which opens the first chapter
 * - after a jump to a part, Back from another page brings the story back, at that part
 * - a jump made from the keyboard takes the keyboard into the part
 */
import { expect, test, type Page } from "@playwright/test";

const NAME = "Meet José Protacio Rizal Mercado y Alonso Realonda";
const PARTS = ["Family", "Schooling", "Travels", "Loves", "Writings", "Dapitan and the last days"];

/**
 * How far anything reaches past the screen. The page's <main> clips sideways
 * (SitePage), so the document's own width cannot show a block cut off inside
 * it; main's scroll width can.
 */
function sidewaysOverflow(page: Page) {
  return page.evaluate(() => {
    const doc = document.documentElement;
    const main = document.querySelector("main");
    return Math.max(doc.scrollWidth - doc.clientWidth, main ? main.scrollWidth - main.clientWidth : 0);
  });
}

test("the front page's Rizal band opens his full story, part by part", async ({ page }) => {
  await page.goto("/");
  const band = page.getByRole("region", { name: NAME });
  await expect(band.getByRole("heading", { level: 2, name: NAME })).toBeVisible();
  await band.getByRole("link", { name: "Read his full story" }).click();
  await expect(page).toHaveURL(/\/life$/);

  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 1, name: NAME })).toBeVisible();

  const jump = page.getByRole("navigation", { name: "On this page" });
  await expect(jump.getByRole("link")).toHaveText(PARTS);
  for (const part of PARTS) {
    await jump.getByRole("link", { name: part, exact: true }).click();
    const title = page.getByRole("heading", { level: 2, name: part, exact: true });
    await expect(title).toBeInViewport();
    // In the viewport is not the same as drawn: a part that never slid in is still transparent.
    await expect(title.locator("xpath=ancestor::*[@data-from][1]")).toHaveCSS("opacity", "1");
  }

  for (const link of await page.getByRole("main").getByRole("link").all()) {
    const box = (await link.boundingBox())!;
    expect(box.height, (await link.textContent()) ?? "").toBeGreaterThanOrEqual(44);
  }
  expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(0);

  await page.getByRole("link", { name: "Start reading" }).click();
  await expect(page).toHaveURL(/\/lesson\//);
});

test("after a jump to a part, Back from another page brings the story back, at that part", async ({ page }) => {
  await page.goto("/life");
  const jump = page.getByRole("navigation", { name: "On this page" }).getByRole("link", { name: "Writings", exact: true });
  await jump.click();
  await expect(page).toHaveURL(/\/life#writings$/);
  // The same link once more changes nothing: still one entry for the part, still with what the router needs.
  await jump.click();
  await page.getByRole("link", { name: "See the two novels" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "The novels" })).toBeVisible();

  await page.goBack();
  // The address alone proves nothing: the fault this guards was the story's address over the page of the novels.
  await expect(page).toHaveURL(/\/life#writings$/);
  await expect(page.getByRole("heading", { level: 1, name: NAME })).toBeAttached();
  await expect(page.getByRole("heading", { level: 1, name: "The novels" })).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 2, name: "Writings", exact: true })).toBeInViewport();

  // One more step back is the story before the jump, at its top.
  await page.goBack();
  await expect(page).toHaveURL(/\/life$/);
  await expect(page.getByRole("heading", { level: 1, name: NAME })).toBeInViewport();
});

test("a part's address put in the address bar, with no link clicked, also comes back after another page", async ({ page }) => {
  await page.goto("/life");
  await expect(page.getByRole("heading", { level: 1, name: NAME })).toBeVisible();
  // A reader types after the page has come alive, so wait for that: the router has put its state on the entry.
  await page.waitForFunction(() => window.history.state != null);
  // The same thing the address bar does when "#writings" is typed after the open page's address: a jump with no click.
  await page.goto("/life#writings");
  await expect(page.getByRole("heading", { level: 2, name: "Writings", exact: true })).toBeInViewport();
  await page.getByRole("link", { name: "See the two novels" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "The novels" })).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(/\/life#writings$/);
  await expect(page.getByRole("heading", { level: 1, name: NAME })).toBeAttached();
  await expect(page.getByRole("heading", { level: 1, name: "The novels" })).toHaveCount(0);
});

test("a jump made from the keyboard takes the keyboard into the part", async ({ page }) => {
  await page.goto("/life");
  await page.getByRole("navigation", { name: "On this page" }).getByRole("link", { name: "Writings", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 2, name: "Writings", exact: true })).toBeInViewport();
  // The next stop is inside the part, not back in the list at the top of the page.
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "See the two novels" })).toBeFocused();
  await expect(page.getByRole("link", { name: "See the two novels" })).toBeInViewport();
});

test("the story is in Tagalog for a reader who chose it", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("rizalai.lang", "tl"));
  await page.goto("/life");
  await expect(page.getByRole("heading", { level: 1, name: "Kilalanin si José Protacio Rizal Mercado y Alonso Realonda" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Sa pahinang ito" }).getByRole("link")).toHaveText(["Pamilya", "Pag-aaral", "Paglalakbay", "Mga pag-ibig", "Mga akda", "Dapitan at ang mga huling araw"]);
  expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(0);
});
