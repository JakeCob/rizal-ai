/**
 * Behaviors (plan 030, D57): what a shared link shows, read the way a site that builds link
 * previews reads it: one request for the page, no script run, then one request for the picture.
 * - the front page and two pages of the menu each send a title, a description, their own address
 *   and the picture, all with full addresses
 * - the picture is served, as a JPEG
 */
import { expect, test } from "@playwright/test";

const SITE = "https://rizal-ai.vercel.app";
// How Facebook's reader names itself. Next.js sends such a reader the whole head at once.
const READER = { "user-agent": "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)" };

const tag = (html: string, key: string) => {
  const found = html.match(new RegExp(`<meta (?:property|name)="${key}" content="([^"]*)"`));
  return found ? found[1].replace(/&#x27;/g, "'").replace(/&amp;/g, "&") : null;
};

for (const [path, title, description] of [
  ["/", "RizalAI", "The works and life of José Rizal, one short chapter at a time."],
  ["/life", "José Rizal, 1861 to 1896 | RizalAI", "The life of José Rizal, from his birth in Calamba in 1861 to his death in Manila in 1896."],
  ["/talk", "Talk to Piso | RizalAI", "Ask Piso, an AI character of José Rizal, about his life and his books. The answers are written by AI. They are not Rizal's own words."],
] as const) {
  test(`a shared link to ${path} shows its title, its description and the picture`, async ({ request }) => {
    const page = await request.get(path, { headers: READER });
    expect(page.status()).toBe(200);
    const html = await page.text();
    expect(tag(html, "og:title")).toBe(title);
    expect(tag(html, "og:description")).toBe(description);
    expect(tag(html, "description")).toBe(description);
    expect(tag(html, "og:site_name")).toBe("RizalAI");
    expect(tag(html, "og:type")).toBe("website");
    expect(tag(html, "og:url")).toBe(path === "/" ? SITE : SITE + path);
    expect(tag(html, "og:image")).toBe(`${SITE}/share/rizalai.jpg`);
    expect([tag(html, "og:image:width"), tag(html, "og:image:height")]).toEqual(["1200", "630"]);
    expect(tag(html, "og:image:alt")).toMatch(/RizalAI logo/);
    expect(tag(html, "twitter:card")).toBe("summary_large_image");
    expect(tag(html, "twitter:image")).toBe(`${SITE}/share/rizalai.jpg`);
  });
}

test("the picture of a shared link is served as a JPEG", async ({ request }) => {
  const picture = await request.get("/share/rizalai.jpg", { headers: READER });
  expect(picture.status()).toBe(200);
  expect(picture.headers()["content-type"]).toBe("image/jpeg");
  const bytes = await picture.body();
  expect(bytes.length).toBeGreaterThan(20_000);
  expect(bytes.length).toBeLessThan(300_000);
});
