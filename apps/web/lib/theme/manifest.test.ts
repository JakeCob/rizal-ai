/**
 * Behaviors (plan 012, D39): the web app manifest carries the new palette
 * and a maskable icon.
 * - theme_color is the light --primary and background_color the light
 *   --background, both as hex (within one 8-bit step of the tokens)
 * - the icons are the 192 and 512 PNGs and a maskable 512 (the owner's logo
 *   since plan 016), and every listed file exists, in public/ or
 *   as a Next metadata file in app/. No SVG entry: Chrome prefers an "any"
 *   SVG for the install icon
 * - plan 016: the tab icon is app/icon.png, cut from the logo; there is no
 *   app/icon.svg any more
 * - plan 013 E: each PNG icon's pixel size matches its declared sizes, and
 *   the service worker's shell cache (v9 since plan 016) holds the header
 *   mark (both densities) so the tree header paints offline
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseTokens, resolveValue, toRgba } from "./contrast";

const WEB = path.resolve(__dirname, "../..");
const manifest = JSON.parse(readFileSync(path.join(WEB, "public/manifest.json"), "utf8")) as {
  theme_color: string;
  background_color: string;
  icons: { src: string; sizes: string; type: string; purpose?: string }[];
};
const tokens = parseTokens(readFileSync(path.join(WEB, "app/globals.css"), "utf8"));

function tokenRgb255(name: string) {
  const c = toRgba(resolveValue(tokens.light.get(name) as string, tokens.light));
  return [c.r, c.g, c.b].map((v) => v * 255);
}

function hexRgb255(hex: string) {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
}

describe("manifest.json", () => {
  it.each([
    ["theme_color", "primary"],
    ["background_color", "background"],
  ] as const)("%s matches the light --%s", (key, token) => {
    const hex = manifest[key];
    expect(hex).toMatch(/^#[0-9a-f]{6}$/i);
    const want = tokenRgb255(token);
    hexRgb255(hex).forEach((v, i) => expect(Math.abs(v - want[i])).toBeLessThanOrEqual(1));
  });

  it("lists the 192 and 512 PNGs and a maskable 512, all present, and no svg", () => {
    const find = (sizes: string, purpose?: string) =>
      manifest.icons.find((i) => i.sizes === sizes && (purpose ? i.purpose === purpose : i.purpose !== "maskable"));
    expect(manifest.icons.find((i) => i.type === "image/svg+xml")).toBeUndefined();
    expect(find("192x192")).toBeDefined();
    expect(find("512x512")).toBeDefined();
    expect(find("512x512", "maskable")).toBeDefined();
    for (const icon of manifest.icons) {
      const served = existsSync(path.join(WEB, "public", icon.src)) || existsSync(path.join(WEB, "app", icon.src));
      expect(served, icon.src).toBe(true);
    }
  });

  it("declares each PNG at its real pixel size", () => {
    for (const icon of manifest.icons.filter((i) => i.type === "image/png")) {
      const b = readFileSync(path.join(WEB, "public", icon.src));
      expect(`${b.readUInt32BE(16)}x${b.readUInt32BE(20)}`, icon.src).toBe(icon.sizes);
    }
  });
});

describe("sw.js", () => {
  const sw = readFileSync(path.join(WEB, "public/sw.js"), "utf8");
  it("bumps the shell cache and holds the header mark", () => {
    expect(sw).toMatch(/const CACHE = "rizalai-shell-v13";/);
    const shell = sw.match(/const SHELL = (\[[^\]]*\]);/)?.[1] ?? "[]";
    const list = JSON.parse(shell) as string[];
    expect(list).toEqual(expect.arrayContaining(["/", "/manifest.json", "/icon.png", "/logo/mark-64.png", "/logo/mark-128.png"]));
    // The pages of the menu (plan 021) open from the shell too.
    expect(list).toEqual(expect.arrayContaining(["/works", "/life", "/talk", "/quiz", "/contact"]));
    // And the privacy page (plan 033), so the installed app can show it.
    expect(list).toContain("/privacy");
    for (const f of list.filter((x) => x !== "/")) {
      expect(existsSync(path.join(WEB, "public", f)) || existsSync(path.join(WEB, "app", f)), f).toBe(true);
    }
  });
});

describe("the tab icon", () => {
  it("is app/icon.png from the logo, with no svg beside it", () => {
    expect(existsSync(path.join(WEB, "app/icon.png"))).toBe(true);
    expect(existsSync(path.join(WEB, "app/icon.svg"))).toBe(false);
  });
});
