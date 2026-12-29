/**
 * Plan 014 F, SPEC.md 6.1.1: the interface language on a phone. The picker
 * switches without a reload, the choice survives one, a lesson plays from the
 * story to its end in Tagalog, and nothing runs off a narrow screen.
 */
import { expect, test, type Page } from "@playwright/test";

const LESSON = "/lesson/0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";

async function toTagalog(page: Page) {
  await page.getByRole("button", { name: "Language: English" }).click();
  await page.getByRole("button", { name: "Tagalog", exact: true }).click();
}

async function expectNoOverflow(page: Page, at: string) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), at).toBeLessThanOrEqual(0);
}

test("the choice switches at once and survives a reload", async ({ page }) => {
  await page.goto("/chapters");
  await expect(page.getByRole("link", { name: "Start reading" })).toBeVisible();
  await toTagalog(page);
  await expect(page.getByRole("link", { name: "Simulan ang pagbasa" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Unang bahagi: Ang pagbabalik ni Ibarra" })).toBeVisible();
  await page.reload({ waitUntil: "commit" });
  await expect(page.locator("html")).toHaveAttribute("lang", "tl");
  await expect(page.getByRole("link", { name: "Simulan ang pagbasa" })).toBeVisible();
  await page.getByRole("button", { name: "Wika: Tagalog" }).click();
  await page.getByRole("button", { name: "English", exact: true }).click();
  await expect(page.getByRole("link", { name: "Start reading" })).toBeVisible();
});

test("a lesson plays through in Tagalog", async ({ page }) => {
  test.setTimeout(60_000);
  const OUT = "playwright-report/screens/tagalog";
  const go = (name: string) => page.getByRole("button", { name, exact: true }).click();
  const tap = async (words: string[]) => {
    for (const w of words) await page.getByRole("group", { name: "Mga salita" }).getByRole("button", { name: w, exact: true }).click();
  };
  await page.goto(LESSON);
  await expect(page.getByText("There is a dinner at Capitan Tiago's house.")).toBeVisible();
  await toTagalog(page);
  await expect(page.getByText("There is a dinner at Capitan Tiago's house.")).toHaveCount(0);
  await page.screenshot({ path: `${OUT}/02-story.png`, animations: "disabled" });
  // The story's four lines, then the quiz from the screen that ends it (plan 019).
  for (let i = 0; i < 4; i++) await go("Magpatuloy");
  await expect(page.getByRole("heading", { level: 1, name: "Nabasa mo na ang kabanatang ito." })).toBeVisible();
  await expectNoOverflow(page, "story end");
  await go("Sagutan ang pagsusulit (6 tanong)");
  await tap(["gabi"]);
  await go("Suriin");
  await expect(page.getByRole("status")).toContainText("Hindi pa tama");
  await expectNoOverflow(page, "feedback");
  await page.screenshot({ path: `${OUT}/04-wrong.png`, animations: "disabled" });
  await go("Magpatuloy");
  await tap(["A", "young", "man", "arrived"]);
  await go("Suriin");
  await go("Magpatuloy");
  await page.screenshot({ path: `${OUT}/05-listen.png`, animations: "disabled" });
  await tap(["Siya", "si", "Crisostomo", "Ibarra"]);
  await go("Suriin");
  await go("Magpatuloy");
  await page.getByRole("radio", { name: "At Capitan Tiago's house" }).click();
  await go("Suriin");
  await go("Magpatuloy");
  await tap(["Dumating", "ang", "isang", "binata"]);
  await go("Suriin");
  await go("Magpatuloy");
  await page.getByRole("radio", { name: "Kapitan Tiago", exact: true }).click();
  await go("Suriin");
  await go("Magpatuloy");
  await expect(page.getByRole("heading", { name: "Tapos na ang aralin" })).toBeVisible();
  await page.locator('[data-completion="saved"]').waitFor();
  await expect(page.getByText(/tuloy-tuloy/)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Wika: Tagalog" })).toBeInViewport();
  await expectNoOverflow(page, "end");
  await page.screenshot({ path: `${OUT}/06-end.png`, fullPage: true, animations: "disabled" });
  await page.getByRole("link", { name: "Bumalik sa talaan" }).click();
  await expect(page.getByText("Nabasa mo na ang lahat ng kabanata sa ngayon.")).toBeVisible();
  await page.screenshot({ path: `${OUT}/07-home-end.png`, fullPage: true, animations: "disabled" });
  await page.getByRole("link", { name: "Magsanay na" }).click();
  await expect(page.getByText("Balik-aral 1 sa 6")).toBeVisible();
  await expectNoOverflow(page, "practice");
});

test("the open picker stays on a 320px screen, in both languages", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const path of ["/", LESSON]) {
    await page.goto(path);
    for (const [label, other] of [
      ["Language: English", "Tagalog"],
      ["Wika: Tagalog", "English"],
    ]) {
      await page.getByRole("button", { name: label }).click();
      const box = (await page.getByRole("button", { name: other, exact: true }).locator("xpath=..").boundingBox())!;
      expect(box.x, path).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width, path).toBeLessThanOrEqual(320);
      await expectNoOverflow(page, `${path} ${label}`);
      await page.getByRole("button", { name: other, exact: true }).click();
    }
  }
});

// Plan 020 (D49): the first visit takes its language from the place, read from
// the browser's own timezone. A choice in the picker always wins after that.
test.describe("a first visit from the Philippines", () => {
  test.use({ timezoneId: "Asia/Manila" });

  test("opens in Tagalog, and a choice of English is kept", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "tl");
    await expect(page.getByRole("heading", { level: 1, name: "Kilalanin ang pambansang bayani ng Pilipinas na si José Rizal." })).toBeVisible();
    await page.getByRole("button", { name: "Wika: Tagalog" }).click();
    await page.getByRole("button", { name: "English", exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  });
});

test.describe("a first visit from elsewhere", () => {
  test.use({ timezoneId: "America/New_York" });

  test("opens in English", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  });
});
