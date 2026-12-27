/**
 * Behaviors (plan 013 E, D40; plan 016, D46): the Rizal plate, and the logo
 * mark in the header (the icons and the mark are in logo.test.ts).
 * - the portrait source is recorded: SOURCE.md names the Commons page and
 *   says the photograph is in the public domain; the plate caption claims no
 *   more than the source: its date ("1890s") appears in SOURCE.md
 * - provenance: CHECKSUMS.md, written by the render script, lists the md5
 *   of each of the 2 renders, and every committed file matches it, so a
 *   stale or hand-edited render fails
 * - the script's colors are the app's: INK and PAPER equal the light
 *   --foreground and --background within one 8-bit step
 * - every render comes from the committed script, which reads source.jpg and
 *   writes each asset; the assets exist at their sizes (PNG header)
 * - the tree header carries the 32px round logo mark just before the wordmark
 *   (8px apart), as decoration (alt "", aria-hidden, 1x and 2x sources,
 *   decoded async and not lazy), and "RizalAI" stays the heading's
 *   accessible name
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { en } from "@/lib/i18n/en";
import { createMockClient } from "@/lib/api/client";
import { parseTokens, resolveValue, toRgba } from "./contrast";

const WEB = path.resolve(__dirname, "../..");
const mock = createMockClient(0);
vi.mock("@/lib/api", () => ({ getApiClient: () => mock }));

/** Width and height from a PNG's IHDR chunk. */
function pngSize(file: string): [number, number] {
  const b = readFileSync(file);
  expect(b.subarray(1, 4).toString("latin1"), file).toBe("PNG");
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
}

const ASSETS: [string, number, number][] = [
  ["public/rizal/plate-240.png", 240, 320],
  ["public/rizal/plate-480.png", 480, 640],
  // The photograph itself, in grey, behind the front page's title (plan 017).
  ["public/rizal/hero-600.jpg", 600, 853],
];

describe("the portrait source", () => {
  it("records the Commons page and the public domain status", () => {
    const source = readFileSync(path.join(WEB, "public/rizal/SOURCE.md"), "utf8");
    expect(source).toContain("https://commons.wikimedia.org/wiki/File:Jose_Rizal_full.jpg");
    expect(source).toContain("Public domain");
    expect(existsSync(path.join(WEB, "public/rizal/source.jpg"))).toBe(true);
  });

  it("renders every asset from source.jpg with the committed script", () => {
    const script = readFileSync(path.join(WEB, "scripts/render-rizal.cjs"), "utf8");
    expect(script).toContain("source.jpg");
    for (const [file] of ASSETS) expect(script, file).toContain(path.basename(file));
  });

  it.each(ASSETS)("%s is %ix%i", (file, w, h) => {
    if (file.endsWith(".jpg")) {
      // A photograph: a JPEG, and small enough for a phone on mobile data.
      const b = readFileSync(path.join(WEB, file));
      expect(b.readUInt16BE(0), file).toBe(0xffd8);
      expect(b.length, file).toBeLessThan(60_000);
      return;
    }
    expect(pngSize(path.join(WEB, file))).toEqual([w, h]);
  });

  it("captions the plate with no more than the source records", () => {
    expect(en.plateCaption).toBe("Jose Rizal, 1890s");
    const source = readFileSync(path.join(WEB, "public/rizal/SOURCE.md"), "utf8");
    expect(source).toContain(en.plateCaption.split(", ")[1]);
  });

  it("matches every render to the checksum the script wrote", () => {
    const sums = readFileSync(path.join(WEB, "public/rizal/CHECKSUMS.md"), "utf8");
    const listed = new Map([...sums.matchAll(/^- `([0-9a-f]{32})` (\S+)$/gm)].map((m) => [m[2], m[1]]));
    expect([...listed.keys()].sort()).toEqual(ASSETS.map(([f]) => f).sort());
    for (const [file] of ASSETS) {
      const md5 = createHash("md5").update(readFileSync(path.join(WEB, file))).digest("hex");
      expect(md5, file).toBe(listed.get(file));
    }
  });

  it("draws in the app's own colors", () => {
    const script = readFileSync(path.join(WEB, "scripts/render-rizal.cjs"), "utf8");
    const tokens = parseTokens(readFileSync(path.join(WEB, "app/globals.css"), "utf8"));
    const want = (name: string) => {
      const c = toRgba(resolveValue(tokens.light.get(name) ?? "", tokens.light));
      return [c.r, c.g, c.b].map((v) => Math.round(v * 255));
    };
    const triple = (name: string) => (script.match(new RegExp(`const ${name} = \\[(\\d+), (\\d+), (\\d+)\\];`)) ?? []).slice(1).map(Number);
    const close = (got: number[], exp: number[], label: string) => {
      expect(got, label).toHaveLength(3);
      got.forEach((v, i) => expect(Math.abs(v - exp[i]), label).toBeLessThanOrEqual(1));
    };
    close(triple("INK"), want("foreground"), "INK");
    close(triple("PAPER"), want("background"), "PAPER");
  });
});

describe("the tree header mark", () => {
  it("sits before the wordmark as decoration, and the wordmark names the heading", async () => {
    const { default: TreePage } = await import("@/app/chapters/page");
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { container } = render(
      <QueryClientProvider client={qc}>
        <TreePage />
      </QueryClientProvider>,
    );
    const heading = screen.getByRole("heading", { level: 1, name: "RizalAI" });
    const img = container.querySelector("header img")!;
    expect(img).not.toBeNull();
    expect(img).toHaveAttribute("alt", "");
    expect(img).toHaveAttribute("aria-hidden", "true");
    expect(img).toHaveAttribute("src", "/logo/mark-64.png");
    expect(img.getAttribute("srcset")).toMatch(/\/logo\/mark-64\.png 1x,\s*\/logo\/mark-128\.png 2x/);
    expect(img).toHaveAttribute("width", "32");
    expect(img).toHaveAttribute("height", "32");
    expect(img).toHaveAttribute("decoding", "async");
    expect(img).not.toHaveAttribute("loading", "lazy");
    // Directly before the wordmark in the header row, 8px apart (the header
    // stays the h1's parent, which the e2e specs rely on to find it).
    // The mark is wrapped in its own link to the front page (plan 017), hidden from screen readers and the tab order.
    const markLink = img.parentElement!;
    expect(markLink.tagName).toBe("A");
    expect(markLink).toHaveAttribute("aria-hidden", "true");
    expect(markLink).toHaveAttribute("tabindex", "-1");
    expect(markLink.nextElementSibling).toBe(heading);
    expect(heading.parentElement?.tagName).toBe("HEADER");
    expect(img).toHaveClass("mr-2");
    // The wordmark takes the row's free space, so the portrait and the name
    // stay together on the left at every width (the stats hide from lg).
    expect(heading).toHaveClass("mr-auto");
  });
});
