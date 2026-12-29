/**
 * Behaviors (plan 017): the book images are the real things, and say so.
 * - each source is committed outside public/ and brand/books/SOURCE.md records
 *   where it came from, its license, and exactly what it shows
 * - every served image is cut from its source by the committed script, exists
 *   as a JPEG at its width, and matches the checksum the script wrote
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const WEB = path.resolve(__dirname, "../..");
const RENDERS: [string, number][] = [
  ["public/books/noli-cover-280.jpg", 280],
  ["public/books/noli-cover-560.jpg", 560],
  ["public/books/fili-cover-280.jpg", 280],
  ["public/books/fili-cover-560.jpg", 560],
];

/** Width from a baseline or progressive JPEG's start-of-frame segment. */
function jpegWidth(file: string): number {
  const b = readFileSync(path.join(WEB, file));
  expect(b.readUInt16BE(0), file).toBe(0xffd8);
  let i = 2;
  while (i < b.length) {
    const marker = b.readUInt16BE(i);
    const size = b.readUInt16BE(i + 2);
    if (marker >= 0xffc0 && marker <= 0xffc2) return b.readUInt16BE(i + 7);
    i += 2 + size;
  }
  throw new Error(`${file}: no frame header`);
}

describe("the book images", () => {
  it("records where each source came from, and keeps the sources out of public/", () => {
    const source = readFileSync(path.join(WEB, "brand/books/SOURCE.md"), "utf8");
    expect(source).toContain("https://commons.wikimedia.org/wiki/File:Noli_Me_Tangere.jpg");
    expect(source).toMatch(/Public domain/);
    // Said plainly: the Fili image came from the owner, is not the 1891 cover, and its rights are not confirmed.
    expect(source).toMatch(/supplied by the owner/);
    expect(source).toMatch(/not the cover of the 1891 first edition/);
    expect(source).toMatch(/rights are not confirmed/);
    for (const f of ["noli-cover-source.jpg", "fili-cover-source.jpg"]) {
      expect(existsSync(path.join(WEB, "brand/books", f)), f).toBe(true);
      expect(existsSync(path.join(WEB, "public/books", f)), f).toBe(false);
    }
  });

  it("cuts every image with the committed script", () => {
    const script = readFileSync(path.join(WEB, "scripts/render-books.cjs"), "utf8");
    for (const [file] of RENDERS) expect(script, file).toContain(file);
  });

  it.each(RENDERS)("%s is a JPEG %i px wide", (file, width) => {
    expect(jpegWidth(file)).toBe(width);
  });

  it("matches every render to the checksum the script wrote", () => {
    const sums = readFileSync(path.join(WEB, "brand/books/CHECKSUMS.md"), "utf8");
    const listed = new Map([...sums.matchAll(/^- `([0-9a-f]{32})` (\S+)$/gm)].map((m) => [m[2], m[1]]));
    expect([...listed.keys()].sort()).toEqual(RENDERS.map(([f]) => f).sort());
    for (const [file] of RENDERS) {
      expect(createHash("md5").update(readFileSync(path.join(WEB, file))).digest("hex"), file).toBe(listed.get(file));
    }
  });
});
