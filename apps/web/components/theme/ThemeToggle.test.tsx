/**
 * Behaviors (plan 013, D40): the header's sun and moon button.
 * - on a light scheme it shows the sun of the Philippine flag and offers dark
 *   ("Switch to dark mode"), and on a dark scheme it shows the moon and offers
 *   light ("Switch to light mode"): the icon is the mode you are in
 * - a tap stores the choice, applies it to <html>, and flips the label
 * - with a storage that throws, a tap still switches for the session
 * - a choice made in another tab switches this one too
 * - it is a plain button (no aria-pressed) with a 44px box and a focus ring
 */
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { THEME_KEY } from "./theme";
import { ThemeToggle } from "./ThemeToggle";

const html = document.documentElement;

beforeEach(() => {
  localStorage.clear();
  html.removeAttribute("data-theme");
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ThemeToggle", () => {
  it("offers dark on a light scheme, and a tap stores, applies and flips", async () => {
    const user = userEvent.setup();
    render(<ThemeToggle />);
    const button = screen.getByRole("button", { name: "Switch to dark mode" });
    expect(button).not.toHaveAttribute("aria-pressed");
    expect(button).toHaveClass("h-11", "w-11", "focus-visible:ring-4");
    expect(button.querySelector('svg[data-motif="sun"]')).not.toBeNull();
    expect(button.querySelector("svg.lucide-moon")).toBeNull();
    await user.click(button);
    expect(html.getAttribute("data-theme")).toBe("dark");
    expect(localStorage.getItem(THEME_KEY)).toBe("dark");
    const back = screen.getByRole("button", { name: "Switch to light mode" });
    expect(back.querySelector("svg.lucide-moon")).not.toBeNull();
    expect(back.querySelector('svg[data-motif="sun"]')).toBeNull();
    await user.click(back);
    expect(html.getAttribute("data-theme")).toBe("light");
    expect(localStorage.getItem(THEME_KEY)).toBe("light");
    expect(screen.getByRole("button", { name: "Switch to dark mode" })).toBeInTheDocument();
  });

  it("offers light when the system is dark and nothing is stored", async () => {
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("dark"), media: q, addEventListener: () => undefined, removeEventListener: () => undefined }));
    render(<ThemeToggle />);
    expect(await screen.findByRole("button", { name: "Switch to light mode" })).toBeInTheDocument();
  });

  it("still switches for the session when storage throws", async () => {
    const boom = () => {
      throw new Error("blocked");
    };
    vi.stubGlobal("localStorage", { getItem: boom, setItem: boom, removeItem: boom });
    const user = userEvent.setup();
    render(<ThemeToggle />);
    await act(async () => {
      await user.click(screen.getByRole("button", { name: "Switch to dark mode" }));
    });
    expect(html.getAttribute("data-theme")).toBe("dark");
    expect(screen.getByRole("button", { name: "Switch to light mode" })).toBeInTheDocument();
  });

  it("follows a choice made in another tab", async () => {
    render(<ThemeToggle />);
    expect(screen.getByRole("button", { name: "Switch to dark mode" })).toBeInTheDocument();
    localStorage.setItem(THEME_KEY, "dark");
    await act(async () => {
      window.dispatchEvent(new StorageEvent("storage", { key: THEME_KEY, newValue: "dark" }));
    });
    expect(html.getAttribute("data-theme")).toBe("dark");
    expect(screen.getByRole("button", { name: "Switch to light mode" })).toBeInTheDocument();
  });
});
