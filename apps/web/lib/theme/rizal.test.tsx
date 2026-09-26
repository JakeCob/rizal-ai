/**
 * Behaviors (plan 013 E, D40): Rizal as the logo.
 * - the portrait source is recorded: SOURCE.md names the Commons page and
 *   says the photograph is in the public domain; the plate caption claims no
 *   more than the source: its date ("1890s") appears in SOURCE.md
 * - provenance: CHECKSUMS.md, written by the render script, lists the md5
 *   of each of the 8 renders, and every committed file matches it, so a
 *   stale or hand-edited render fails
 * - the script's colors are the app's: INK, PAPER, BLUE and GOLD equal the
 *   light --foreground, --background, --primary and --accent within one
 *   8-bit step
 * - every render comes from the committed script, which reads source.jpg and
 *   writes each asset; the assets exist at their sizes (PNG header)
 * - the tree header carries a 32px round portrait just before the wordmark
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
import { PLATE_CAPTION } from "@/components/card/ReflectionCard";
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
  ["public/rizal/portrait-64.png", 64, 64],
  ["public/rizal/portrait-128.png", 128, 128],
  ["public/rizal/plate-240.png", 240, 320],
  ["public/rizal/plate-480.png", 480, 640],
  ["app/apple-icon.png", 180, 180],
  ["public/icon-192.png", 192, 192],
  ["public/icon-512.png", 512, 512],
  ["public/icon-maskable-512.png", 512, 512],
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
    expect(pngSize(path.join(WEB, file))).toEqual([w, h]);
  });

  it("captions the plate with no more than the source records", () => {
    expect(PLATE_CAPTION).toBe("Jose Rizal, 1890s");
    const source = readFileSync(path.join(WEB, "public/rizal/SOURCE.md"), "utf8");
    expect(source).toContain(PLATE_CAPTION.split(", ")[1]);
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
    const hex = (name: string) => {
      const h = script.match(new RegExp(`const ${name} = "#([0-9A-Fa-f]{6})";`))?.[1] ?? "";
      return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
    };
    const close = (got: number[], exp: number[], label: string) => {
      expect(got, label).toHaveLength(3);
      got.forEach((v, i) => expect(Math.abs(v - exp[i]), label).toBeLessThanOrEqual(1));
    };
    close(triple("INK"), want("foreground"), "INK");
    close(triple("PAPER"), want("background"), "PAPER");
    close(hex("BLUE"), want("primary"), "BLUE");
    close(hex("GOLD"), want("accent"), "GOLD");
  });
});

describe("the tree header portrait", () => {
  it("sits before the wordmark as decoration, and the wordmark names the heading", async () => {
    const { default: TreePage } = await import("@/app/page");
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
    expect(img).toHaveAttribute("src", "/rizal/portrait-64.png");
    expect(img.getAttribute("srcset")).toMatch(/\/rizal\/portrait-64\.png 1x,\s*\/rizal\/portrait-128\.png 2x/);
    expect(img).toHaveAttribute("width", "32");
    expect(img).toHaveAttribute("height", "32");
    expect(img).toHaveAttribute("decoding", "async");
    expect(img).not.toHaveAttribute("loading", "lazy");
    // Directly before the wordmark in the header row, 8px apart (the header
    // stays the h1's parent, which the e2e specs rely on to find it).
    expect(img.nextElementSibling).toBe(heading);
    expect(heading.parentElement?.tagName).toBe("HEADER");
    expect(img).toHaveClass("mr-2");
    // The wordmark takes the row's free space, so the portrait and the name
    // stay together on the left at every width (the stats hide from lg).
    expect(heading).toHaveClass("mr-auto");
  });
});
