/**
 * Behaviors (plan 014 E, D42): every button is flat and printed.
 * - an ink border, no raised lip, at least 44px tall, a visible focus outline
 * - the same look works on a link
 * - no lip is left anywhere in the source or the tokens
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PrintButton, printButton } from "./print-button";

const ROOT = path.resolve(__dirname, "../..");
const sources = ["app", "components"].flatMap((dir) =>
  readdirSync(path.join(ROOT, dir), { recursive: true, encoding: "utf8" })
    .filter((f) => /\.(tsx|css)$/.test(f) && !f.includes(".test."))
    .map((f) => path.join(ROOT, dir, f)),
);

describe("PrintButton", () => {
  it.each(["primary", "success", "danger", "plain"] as const)("is flat with an ink border in the %s tone", (tone) => {
    render(<PrintButton tone={tone}>Check</PrintButton>);
    const button = screen.getByRole("button", { name: "Check" });
    expect(button).toHaveClass("border", "border-foreground", "focus-visible:outline-2");
    expect(button).toHaveAttribute("type", "button");
    expect(button.className).not.toMatch(/translate-y|uppercase/);
  });

  it("is 52px tall, and 44px when small", () => {
    expect(printButton()).toContain("min-h-13");
    expect(printButton({ size: "small" })).toContain("min-h-11");
  });

  it("leaves no raised lip in the app", () => {
    expect(sources.length).toBeGreaterThan(20);
    for (const file of sources) {
      const text = readFileSync(file, "utf8");
      expect(text, file).not.toMatch(/-lip\b|--lip/);
      expect(text, file).not.toMatch(/shadow-\[0_[345]px_0_0/);
    }
  });
});
