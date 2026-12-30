/**
 * Behaviors (plan 016, D46): the owner's logo is the app's icon set.
 * - the source is recorded: brand/SOURCE.md says who provided it and when,
 *   and brand/logo-source.jpeg is committed (outside public/, so it is not
 *   served)
 * - every icon and the header mark come from the committed script, which
 *   reads the source and names each output; each exists at its size
 * - provenance: brand/CHECKSUMS.md, written by the script, lists the md5 of
 *   each of the 7 renders, and every committed file matches it, so a stale
 *   or hand-edited render fails
 * - the header mark is cut round and the install icons have clear corners
 *   (an alpha channel); the apple and maskable icons are full bleed (none)
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const WEB = path.resolve(__dirname, "../..");

/** Width, height and color type (6 is RGBA, 2 is RGB) from a PNG's IHDR chunk. */
function png(file: string): [number, number, number] {
  const b = readFileSync(path.join(WEB, file));
  expect(b.subarray(1, 4).toString("latin1"), file).toBe("PNG");
  return [b.readUInt32BE(16), b.readUInt32BE(20), b[25]];
}

const RGBA = 6;
const RGB = 2;
const ASSETS: [string, number, number][] = [
  ["app/icon.png", 96, RGBA],
  ["app/apple-icon.png", 180, RGB],
  ["public/icon-192.png", 192, RGBA],
  ["public/icon-512.png", 512, RGBA],
  ["public/icon-maskable-512.png", 512, RGB],
  ["public/logo/mark-64.png", 64, RGBA],
  ["public/logo/mark-128.png", 128, RGBA],
];

describe("the logo", () => {
  it("records where the source came from, and keeps it out of public/", () => {
    const source = readFileSync(path.join(WEB, "brand/SOURCE.md"), "utf8");
    expect(source).toContain("the owner provided it on 2026-12-27");
    expect(existsSync(path.join(WEB, "brand/logo-source.jpeg"))).toBe(true);
    expect(existsSync(path.join(WEB, "public/logo/logo-source.jpeg"))).toBe(false);
  });

  it("cuts every asset from the source with the committed script", () => {
    const script = readFileSync(path.join(WEB, "scripts/render-logo.cjs"), "utf8");
    expect(script).toContain("brand/logo-source.jpeg");
    for (const [file] of ASSETS) expect(script, file).toContain(file);
  });

  it.each(ASSETS)("%s is %i px square with the right corners", (file, size, colorType) => {
    expect(png(file)).toEqual([size, size, colorType]);
  });

  it("matches every render to the checksum the script wrote", () => {
    const sums = readFileSync(path.join(WEB, "brand/CHECKSUMS.md"), "utf8");
    const listed = new Map([...sums.matchAll(/^- `([0-9a-f]{32})` (\S+)$/gm)].map((m) => [m[2], m[1]]));
    // The same script also renders the picture a shared link shows, which lib/site/share.test.ts holds (plan 030).
    expect([...listed.keys()].sort()).toEqual([...ASSETS.map(([f]) => f), "public/share/rizalai.jpg"].sort());
    for (const [file] of ASSETS) {
      const md5 = createHash("md5").update(readFileSync(path.join(WEB, file))).digest("hex");
      expect(md5, file).toBe(listed.get(file));
    }
  });
});
