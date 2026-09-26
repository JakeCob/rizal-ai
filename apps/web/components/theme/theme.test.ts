/**
 * Behaviors (plan 013, D40): the theme choice.
 * - readStored returns "light" or "dark" from localStorage key rizalai.theme,
 *   and null for anything else or when storage throws
 * - store writes the key and never throws
 * - apply sets data-theme on <html> (or removes it for null, back to the
 *   system) and points the theme-color metas at the chosen scheme's color,
 *   read from the html data attributes (no hex here)
 * - effective is the applied choice, else the stored one, else the system
 * - the no-flash script sets data-theme from storage before paint, ignores
 *   junk, survives a throwing storage, and leaves the theme-color metas
 *   alone (React owns them; apply() repoints them after hydration)
 * - a choice made in another tab (a storage event on rizalai.theme) is
 *   applied here too
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NO_FLASH_SCRIPT, THEME_KEY, apply, effective, onStorage, readStored, store } from "./theme";

const html = document.documentElement;

function metas() {
  document.head.innerHTML =
    '<meta name="theme-color" media="(prefers-color-scheme: light)" content="L">' +
    '<meta name="theme-color" media="(prefers-color-scheme: dark)" content="D">';
  html.setAttribute("data-theme-color-light", "L");
  html.setAttribute("data-theme-color-dark", "D");
}

function throwingStorage() {
  const boom = () => {
    throw new Error("blocked");
  };
  vi.stubGlobal("localStorage", { getItem: boom, setItem: boom, removeItem: boom });
}

function systemDark(dark: boolean) {
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: dark && q.includes("dark"), media: q, addEventListener: () => undefined, removeEventListener: () => undefined }));
}

beforeEach(() => {
  localStorage.clear();
  html.removeAttribute("data-theme");
  metas();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("readStored and store", () => {
  it("round-trips light and dark under the rizalai.theme key", () => {
    store("dark");
    expect(localStorage.getItem(THEME_KEY)).toBe("dark");
    expect(readStored()).toBe("dark");
    store("light");
    expect(readStored()).toBe("light");
  });

  it("reads anything else as no choice", () => {
    localStorage.setItem(THEME_KEY, "sepia");
    expect(readStored()).toBeNull();
    localStorage.removeItem(THEME_KEY);
    expect(readStored()).toBeNull();
  });

  it("survives a storage that throws", () => {
    throwingStorage();
    expect(readStored()).toBeNull();
    expect(() => store("dark")).not.toThrow();
  });
});

describe("apply", () => {
  it("sets data-theme and points both theme-color metas at the chosen color", () => {
    apply("dark");
    expect(html.getAttribute("data-theme")).toBe("dark");
    const contents = [...document.querySelectorAll('meta[name="theme-color"]')].map((m) => m.getAttribute("content"));
    expect(contents).toEqual(["D", "D"]);
    apply("light");
    expect(html.getAttribute("data-theme")).toBe("light");
    expect([...document.querySelectorAll('meta[name="theme-color"]')].map((m) => m.getAttribute("content"))).toEqual(["L", "L"]);
  });

  it("with null removes the attribute and gives each meta its own scheme's color back", () => {
    apply("dark");
    apply(null);
    expect(html.hasAttribute("data-theme")).toBe(false);
    expect([...document.querySelectorAll('meta[name="theme-color"]')].map((m) => m.getAttribute("content"))).toEqual(["L", "D"]);
  });
});

describe("effective", () => {
  it("is the applied choice, else the stored one, else the system", () => {
    systemDark(false);
    expect(effective()).toBe("light");
    systemDark(true);
    expect(effective()).toBe("dark");
    store("light");
    expect(effective()).toBe("light");
    apply("dark");
    expect(effective()).toBe("dark");
  });

  it("follows the applied choice when storage is blocked", () => {
    throwingStorage();
    systemDark(false);
    apply("dark");
    expect(effective()).toBe("dark");
  });
});

describe("the no-flash script", () => {
  const run = () => new Function(NO_FLASH_SCRIPT)();

  it("applies a stored choice to <html> before paint", () => {
    localStorage.setItem(THEME_KEY, "dark");
    run();
    expect(html.getAttribute("data-theme")).toBe("dark");
  });

  it("leaves the system in charge for no choice or junk", () => {
    localStorage.setItem(THEME_KEY, "<img>");
    run();
    expect(html.hasAttribute("data-theme")).toBe(false);
  });

  it("does not throw when storage is blocked", () => {
    throwingStorage();
    expect(run).not.toThrow();
    expect(html.hasAttribute("data-theme")).toBe(false);
  });

  it("does not touch the theme-color metas", () => {
    localStorage.setItem(THEME_KEY, "dark");
    run();
    document.dispatchEvent(new Event("DOMContentLoaded"));
    expect([...document.querySelectorAll('meta[name="theme-color"]')].map((m) => m.getAttribute("content"))).toEqual(["L", "D"]);
  });

  it("contains no hex color", () => {
    expect(NO_FLASH_SCRIPT).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });
});

describe("onStorage (another tab)", () => {
  it("applies a choice stored in another tab", () => {
    localStorage.setItem(THEME_KEY, "dark");
    onStorage(new StorageEvent("storage", { key: THEME_KEY, newValue: "dark" }));
    expect(html.getAttribute("data-theme")).toBe("dark");
    expect([...document.querySelectorAll('meta[name="theme-color"]')].map((m) => m.getAttribute("content"))).toEqual(["D", "D"]);
  });

  it("goes back to the system when the key is cleared, and ignores other keys", () => {
    apply("dark");
    onStorage(new StorageEvent("storage", { key: "something-else", newValue: "x" }));
    expect(html.getAttribute("data-theme")).toBe("dark");
    onStorage(new StorageEvent("storage", { key: THEME_KEY, newValue: null }));
    expect(html.hasAttribute("data-theme")).toBe(false);
  });
});
