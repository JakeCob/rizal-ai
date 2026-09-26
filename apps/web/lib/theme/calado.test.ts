/**
 * Behaviors (plan 013 D, D40): the page texture from md is the calado, the
 * pierced openwork of a barong's front, in place of the banig.
 * - the --calado token is a data URL of the calado tile (floral cutwork
 *   units in a half-drop repeat, drawn in components/motif/paths.ts), with no
 *   ids, in the ink at .07 in light and the paper cream at .05 in both dark
 *   sets; each stroke is that set's rendered --foreground within one 8-bit
 *   step, so a palette change cannot leave the texture in the old ink
 * - the lattice stays faint: its stroke over the desk is under 1.15:1 in both
 *   schemes (one path, so crossings never compound the opacity)
 * - the body applies it from md and removes it at xl (never on phones)
 * - the banig is gone
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { CALADO_TILE } from "@/components/motif/paths";
import { composite, contrast, parseTokens, resolveValue, toRgba } from "./contrast";

const css = readFileSync(path.join(__dirname, "../../app/globals.css"), "utf8");
const layout = readFileSync(path.join(__dirname, "../../app/layout.tsx"), "utf8");
const tokens = parseTokens(css);

describe("the calado texture", () => {
  it.each([
    ["light", tokens.light, "%233f2717", ".07"],
    ["dark", tokens.dark, "%23f5eedc", ".05"],
    ["system dark", tokens.systemDark, "%23f5eedc", ".05"],
    ["stored dark", tokens.storedDark, "%23f5eedc", ".05"],
  ])("draws the calado tile in the %s set", (_name, set, stroke, opacity) => {
    const url = set.get("calado") ?? "";
    expect(url).toMatch(/^url\("data:image\/svg\+xml,/);
    const svg = decodeURIComponent(url.slice(url.indexOf(",") + 1, -2));
    expect(svg).toContain(`d='${CALADO_TILE}'`);
    expect(svg).toContain("width='24' height='24'");
    expect(svg).not.toMatch(/\bid=/);
    expect(url).toContain(`stroke='${stroke}'`);
    expect(url).toContain(`stroke-opacity='${opacity}'`);
  });

  it.each([
    ["light", tokens.light],
    ["dark", tokens.dark],
  ])("stays under 1.15:1 against the desk in %s", (_name, set) => {
    const url = set.get("calado") ?? "";
    const [, hex, alpha] = url.match(/stroke='%23([0-9a-f]{6})' stroke-opacity='([.\d]+)'/) ?? [];
    const ink = { r: parseInt(hex.slice(0, 2), 16) / 255, g: parseInt(hex.slice(2, 4), 16) / 255, b: parseInt(hex.slice(4, 6), 16) / 255 };
    const desk = toRgba(resolveValue(set.get("desk") ?? "", set));
    expect(contrast(composite(ink, Number(alpha), desk), desk)).toBeLessThan(1.15);
    expect((url.match(/<path|%3Cpath/g) ?? []).length).toBe(1);
  });

  it.each([
    ["light", tokens.light],
    ["dark", tokens.dark],
    ["system dark", tokens.systemDark],
    ["stored dark", tokens.storedDark],
  ])("strokes in the %s set's own foreground", (_name, set) => {
    const merged = new Map([...tokens.light, ...set]);
    const [, hex] = (merged.get("calado") ?? "").match(/stroke='%23([0-9a-f]{6})'/) ?? [];
    const fg = toRgba(resolveValue(merged.get("foreground") ?? "", merged));
    const channels = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
    [fg.r, fg.g, fg.b].forEach((v, i) => expect(Math.abs(Math.round(v * 255) - channels[i])).toBeLessThanOrEqual(1));
  });

  it("is a floral cutwork tile: flowers with pierced centers, no connecting trellis", () => {
    // Every subpath is short (a petal, a leaf stroke or a hole), none spans the tile.
    for (const sub of CALADO_TILE.split("M").filter(Boolean)) {
      const nums = sub.match(/-?[\d.]+/g)!.map(Number);
      const [x0, y0] = nums;
      const xs = nums.filter((_, i) => i % 2 === 0);
      const ys = nums.filter((_, i) => i % 2 === 1);
      if (!/a/.test(sub)) expect(Math.max(...xs.map((x) => Math.abs(x - x0)), ...ys.map((y) => Math.abs(y - y0)))).toBeLessThan(6);
    }
    expect(CALADO_TILE.match(/a0\.7 0\.7/g)?.length).toBe(4); // two flowers, a hole each (two arcs per hole)
  });

  it("is a utility the body applies from md and removes at xl", () => {
    expect(css).toMatch(/@utility bg-calado \{\s*background-image: var\(--calado\);\s*background-size: 24px 24px;/);
    const body = layout.match(/<body className="([^"]+)"/)?.[1].split(/\s+/) ?? [];
    expect(body).toContain("md:bg-calado");
    expect(body).toContain("xl:bg-none");
    expect(body.filter((c) => c.endsWith("bg-calado"))).toEqual(["md:bg-calado"]);
  });

  it("replaces the banig everywhere", () => {
    expect(css).not.toMatch(/banig/);
    expect(layout).not.toMatch(/banig/);
  });
});
