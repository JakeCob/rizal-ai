/**
 * Behaviors (plan 030, D57): what a shared link shows in a post or a message.
 * - every page sends the preview tags: the site's name, a title, a description, the page's own
 *   address and one picture, with absolute addresses built from the site's address
 * - each page of the menu, and the contents page, has a description of its own, short enough to
 *   be shown whole, and a preview title that names the page and the site
 * - the Talk page's description says that AI writes the answers and that they are not Rizal's
 *   own words (non-negotiable 1 holds in a preview too)
 * - the picture is 1200 by 630, a JPEG under 300 kB, cut from the owner's logo by the committed
 *   script, with its checksum recorded
 * - a page that names no preview of its own (a lesson, practice) gets the site's
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import { describe, expect, it } from "vitest";
import { metadata as chapters } from "@/app/chapters/layout";
import { metadata as contact } from "@/app/contact/layout";
import { metadata as life } from "@/app/life/layout";
import { metadata as quiz } from "@/app/quiz/layout";
import { metadata as talk } from "@/app/talk/layout";
import { metadata as works } from "@/app/works/layout";
import { PAGES } from "@/components/SiteNav";
import { SHARE_PICTURE, SITE_URL, siteMeta as root } from "./share";

const WEB = path.resolve(__dirname, "../..");
const pages: Record<string, Metadata> = { "/chapters": chapters, "/works": works, "/life": life, "/talk": talk, "/quiz": quiz, "/contact": contact };

type Og = { title?: unknown; description?: unknown; url?: unknown; siteName?: unknown; type?: unknown; images?: unknown };
const og = (meta: Metadata) => meta.openGraph as Og;
const card = (meta: Metadata) => meta.twitter as { card?: unknown; title?: unknown; description?: unknown; images?: unknown };

/** Width and height from a JPEG's frame header (the SOF0 or SOF2 segment). */
function jpeg(file: string): [number, number] {
  const b = readFileSync(path.join(WEB, file));
  expect([b[0], b[1]], file).toEqual([0xff, 0xd8]);
  for (let i = 2; i < b.length; ) {
    const marker = b[i + 1];
    if (marker === 0xc0 || marker === 0xc2) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
    i += 2 + b.readUInt16BE(i + 2);
  }
  throw new Error(`${file}: no frame header`);
}

describe("the site's own preview", () => {
  it("builds absolute addresses from the site's address", () => {
    expect(SITE_URL).toBe("https://rizal-ai.vercel.app");
    expect(String(root.metadataBase)).toBe("https://rizal-ai.vercel.app/");
  });

  it("is what the root layout sends (the layout itself loads fonts, so it is read here and not run)", () => {
    const layout = readFileSync(path.join(WEB, "app/layout.tsx"), "utf8");
    expect(layout).toMatch(/export const metadata: Metadata = \{\s*\.\.\.siteMeta,/);
  });

  it("names the site, a title, a description, the front page's address and the picture", () => {
    expect(og(root)).toMatchObject({ type: "website", siteName: "RizalAI", title: "RizalAI", description: root.description, url: "/" });
    expect(root.description).toBe("The works and life of José Rizal, one short chapter at a time.");
    expect(og(root).images).toEqual([SHARE_PICTURE]);
    expect(card(root)).toMatchObject({ card: "summary_large_image", title: "RizalAI", description: root.description, images: [SHARE_PICTURE] });
  });
});

describe("each page's preview", () => {
  it("covers every page of the menu, and the contents page", () => {
    for (const { href } of PAGES) expect(pages[href], href).toBeDefined();
  });

  it.each(Object.entries(pages))("%s names itself and the site, with its own address and the picture", (href, meta) => {
    expect(meta.title).toEqual(expect.stringMatching(/\S/));
    expect(og(meta)).toMatchObject({ type: "website", siteName: "RizalAI", title: `${String(meta.title)} | RizalAI`, description: meta.description, url: href });
    expect(og(meta).images).toEqual([SHARE_PICTURE]);
    expect(card(meta)).toMatchObject({ card: "summary_large_image", title: `${String(meta.title)} | RizalAI`, description: meta.description, images: [SHARE_PICTURE] });
  });

  it("gives each a description of its own, short enough to be shown whole", () => {
    const said = Object.values(pages).map((meta) => String(meta.description));
    for (const words of said) {
      expect(words.length, words).toBeGreaterThanOrEqual(40);
      expect(words.length, words).toBeLessThanOrEqual(160);
    }
    expect(new Set([...said, root.description]).size).toBe(said.length + 1);
  });

  it("says on the Talk page's preview that AI writes the answers, and that they are not Rizal's own words", () => {
    const words = String(talk.description);
    expect(words).toMatch(/AI character/);
    expect(words).toMatch(/written by AI/);
    expect(words).toMatch(/not Rizal's own words/);
  });

  it("has no em dash in any title or description", () => {
    for (const meta of [root, ...Object.values(pages)]) expect(`${String(meta.title)} ${String(meta.description)}`).not.toContain("\u2014");
  });
});

describe("the picture", () => {
  it("is named with its size and what it shows", () => {
    expect(SHARE_PICTURE).toEqual({
      url: "/share/rizalai.jpg",
      width: 1200,
      height: 630,
      type: "image/jpeg",
      alt: "The RizalAI logo: José Rizal in front of a gold sun, on navy",
    });
  });

  it("is 1200 by 630 and under 300 kB, the size the messaging apps ask for", () => {
    expect(jpeg("public/share/rizalai.jpg")).toEqual([1200, 630]);
    expect(readFileSync(path.join(WEB, "public/share/rizalai.jpg")).length).toBeLessThan(300_000);
  });

  it("is cut from the owner's logo by the committed script, which records its checksum", () => {
    expect(readFileSync(path.join(WEB, "scripts/render-logo.cjs"), "utf8")).toContain("public/share/rizalai.jpg");
    const sums = readFileSync(path.join(WEB, "brand/CHECKSUMS.md"), "utf8");
    const listed = sums.match(/^- `([0-9a-f]{32})` public\/share\/rizalai\.jpg$/m);
    expect(listed).not.toBeNull();
    expect(createHash("md5").update(readFileSync(path.join(WEB, "public/share/rizalai.jpg"))).digest("hex")).toBe(listed![1]);
  });
});
