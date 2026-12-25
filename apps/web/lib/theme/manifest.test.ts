/**
 * Behaviors (plan 012, D39): the web app manifest carries the new palette
 * and a maskable icon.
 * - theme_color is the light --primary and background_color the light
 *   --background, both as hex (within one 8-bit step of the tokens)
 * - the icons are the 192 and 512 PNGs and a maskable 512 (the Rizal
 *   portrait since plan 013 E), and every listed file exists, in public/ or
 *   as a Next metadata file in app/. No SVG entry: Chrome prefers an "any"
 *   SVG for the install icon, which would put the sun favicon
 *   (app/icon.svg) over the portrait on the home screen
 * - plan 013 G: the favicon (app/icon.svg) is drawn in the exact flag blue
 *   and yellow, the light --primary and --accent within one 8-bit step
 * - plan 013 E: each PNG icon's pixel size matches its declared sizes, and
 *   the service worker's shell cache moves to v4 and holds the header
 *   portrait (both densities) so the tree header paints offline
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
  it("bumps the shell cache and holds the header portrait", () => {
    expect(sw).toMatch(/const CACHE = "rizalai-shell-v6";/);
    const shell = sw.match(/const SHELL = (\[[^\]]*\]);/)?.[1] ?? "[]";
    const list = JSON.parse(shell) as string[];
    expect(list).toEqual(expect.arrayContaining(["/", "/manifest.json", "/rizal/portrait-64.png", "/rizal/portrait-128.png"]));
    for (const f of list.filter((x) => x !== "/")) {
      expect(existsSync(path.join(WEB, "public", f)) || existsSync(path.join(WEB, "app", f)), f).toBe(true);
    }
  });
});

describe("app/icon.svg", () => {
  it("fills in the light --primary and --accent", () => {
    const svg = readFileSync(path.join(WEB, "app/icon.svg"), "utf8");
    const fills = [...new Set([...svg.matchAll(/fill="(#[0-9a-fA-F]{6})"/g)].map((m) => m[1].toLowerCase()))];
    expect(fills).toHaveLength(2);
    const [bg, sun] = [svg.match(/<rect[^>]*fill="(#[0-9a-fA-F]{6})"/)?.[1] ?? "", svg.match(/<g fill="(#[0-9a-fA-F]{6})"/)?.[1] ?? ""];
    const close = (hex: string, token: string) => {
      const want = tokenRgb255(token);
      hexRgb255(hex).forEach((v, i) => expect(Math.abs(v - want[i]), `${hex} vs --${token}`).toBeLessThanOrEqual(1));
    };
    close(bg, "primary");
    close(sun, "accent");
  });
});
