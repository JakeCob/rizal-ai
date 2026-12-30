/**
 * Behavior (plan 032): on an Android phone the on-screen keyboard must not cover the chat's text box.
 * Chrome on Android lays its keyboard over the page and leaves the page's size alone, so the foot of
 * the chat's sheet, where the text box is, ends up behind the keyboard. The page asks for the other
 * behavior: "interactive-widget=resizes-content" in the viewport tag makes the keyboard shrink the
 * page, and the sheet, which is sized from the page, ends above it.
 *
 * The root layout loads fonts, which a unit test cannot run, so its text is read here. What the
 * browser receives is checked in e2e/talk.spec.ts.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const layout = readFileSync(path.resolve(__dirname, "layout.tsx"), "utf8");

describe("the viewport", () => {
  it("asks the browser to shrink the page above an on-screen keyboard", () => {
    const viewport = layout.slice(layout.indexOf("export const viewport: Viewport = {"));
    expect(viewport.slice(0, viewport.indexOf("};"))).toMatch(/interactiveWidget: "resizes-content"/);
  });

  it("still lets a reader zoom the page", () => {
    expect(layout).not.toMatch(/userScalable|maximumScale/);
  });
});
