/**
 * Behaviors (plan 026, D52): the photograph of the one peso coin on the chat's
 * round button.
 * - the source is recorded: SOURCE.md names the Commons page, the
 *   photographer, the license (CC BY-SA 4.0, which asks for a credit and for
 *   the changes to be named) and what was changed; the downloaded file is
 *   committed
 * - provenance: CHECKSUMS.md, written by the render script, lists the md5 of
 *   each render, and every committed file matches it, so a stale or
 *   hand-edited render fails
 * - every render comes from the committed script; the renders are WebP with
 *   transparency, square, at 56, 112 and 168px (the button at 1x, 2x and 3x)
 * - the --coin token is the photograph's own average silver, as the script
 *   measured it, in every scheme: contrast.test.ts holds that token to 3 to 1
 *   against what lies behind the button, so the token must be the picture's
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseTokens, resolveValue, toRgba } from "./contrast";

const WEB = path.resolve(__dirname, "../..");
const read = (file: string) => readFileSync(path.join(WEB, file), "utf8");

const RENDERS: [string, number][] = [
  ["public/piso/coin-56.webp", 56],
  ["public/piso/coin-112.webp", 112],
  ["public/piso/coin-168.webp", 168],
];

/** Width, height and whether there is transparency, from a WebP's extended header (the VP8X chunk). */
function webp(file: string): { width: number; height: number; alpha: boolean } {
  const b = readFileSync(path.join(WEB, file));
  expect(b.subarray(0, 4).toString("latin1"), file).toBe("RIFF");
  expect(b.subarray(8, 16).toString("latin1"), file).toBe("WEBPVP8X");
  return { alpha: (b[20] & 0x10) !== 0, width: b.readUIntLE(24, 3) + 1, height: b.readUIntLE(27, 3) + 1 };
}

describe("the coin's photograph", () => {
  it("records where it comes from, whose it is, its license and what was changed", () => {
    const source = read("public/piso/SOURCE.md");
    expect(source).toContain("https://commons.wikimedia.org/wiki/File:Philngc1pisoobv.jpg");
    expect(source).toContain("John Alan Elson");
    expect(source).toContain("CC BY-SA 4.0");
    expect(source).toContain("https://creativecommons.org/licenses/by-sa/4.0");
    expect(source).toMatch(/cropped/i);
    expect(source).toMatch(/brightened/i);
    expect(existsSync(path.join(WEB, "public/piso/source.jpg"))).toBe(true);
  });

  it("records where the credit is shown: the contact band's small print, on the front page and the Contact page (plan 032)", () => {
    const source = read("public/piso/SOURCE.md");
    expect(source).toContain("components/landing/sections.tsx");
    expect(source).not.toContain("the line under the chat's label");
    // And the credit is drawn there, with both links.
    const sections = read("components/landing/sections.tsx");
    expect(sections).toContain("t.talkCoinCredit");
    expect(sections).toContain("t.talkCoinLicense");
  });

  it("renders every size from source.jpg with the committed script", () => {
    const script = read("scripts/render-piso.cjs");
    expect(script).toContain("source.jpg");
    for (const [file] of RENDERS) expect(script, file).toContain(path.basename(file));
  });

  it("matches every render to the checksum the script wrote", () => {
    const sums = read("public/piso/CHECKSUMS.md");
    for (const [file] of RENDERS) {
      const md5 = createHash("md5").update(readFileSync(path.join(WEB, file))).digest("hex");
      expect(sums, file).toContain(`\`${md5}\` ${file}`);
    }
  });

  it("is square at the button's size for 1x, 2x and 3x screens, and see-through outside the coin", () => {
    for (const [file, size] of RENDERS) expect(webp(file), file).toEqual({ width: size, height: size, alpha: true });
  });

  it("gives the --coin token the photograph's own average silver, in every scheme", () => {
    const measured = /average silver: rgb\((\d+), (\d+), (\d+)\)/.exec(read("public/piso/CHECKSUMS.md"));
    expect(measured, "CHECKSUMS.md records the average").not.toBeNull();
    const tokens = parseTokens(read("app/globals.css"));
    for (const [scheme, set] of [["light", tokens.light], ["dark", tokens.dark], ["system dark", new Map([...tokens.light, ...tokens.systemDark])]] as const) {
      const c = toRgba(resolveValue(set.get("coin") ?? "", set));
      for (const [i, channel] of [c.r, c.g, c.b].entries()) {
        expect(Math.abs(Math.round(channel * 255) - Number(measured![i + 1])), `${scheme} channel ${i}`).toBeLessThanOrEqual(1);
      }
    }
  });
});
