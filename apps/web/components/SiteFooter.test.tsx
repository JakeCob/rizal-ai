/**
 * Behaviors (plan 021): the menu at the foot of a page, shown at every width
 * (the header's menu has no room below 1024px).
 * - a navigation landmark with its own name, apart from the header's
 * - Home, then the five pages, in the header's order
 * - the entry for the page being read says so
 * - every link is at least 44px tall, and the row wraps
 */
import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { setLang } from "@/lib/i18n";
import { SiteFooter } from "./SiteFooter";

const nav = vi.hoisted(() => ({ pathname: "/" as string | null }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.pathname }));

beforeEach(() => {
  localStorage.clear();
  setLang("en");
  nav.pathname = "/";
});

describe("the menu at the foot of a page", () => {
  it("lists Home and the five pages", () => {
    render(<SiteFooter />);
    const menu = screen.getByRole("navigation", { name: "Site menu" });
    expect(within(menu).getAllByRole("link").map((l) => [l.textContent, l.getAttribute("href")])).toEqual([
      ["Home", "/"],
      ["Works", "/works"],
      ["Life", "/life"],
      ["Talk", "/talk"],
      ["Quiz", "/quiz"],
      ["Contact", "/contact"],
    ]);
  });

  it("marks the page being read", () => {
    nav.pathname = "/quiz";
    render(<SiteFooter />);
    const current = screen.getAllByRole("link").filter((l) => l.getAttribute("aria-current") === "page");
    expect(current.map((l) => l.textContent)).toEqual(["Quiz"]);
  });

  it("gives every link a 44px tap height and lets the row wrap", () => {
    render(<SiteFooter />);
    const menu = screen.getByRole("navigation", { name: "Site menu" });
    expect(menu.className).toContain("flex-wrap");
    for (const link of within(menu).getAllByRole("link")) expect(link.className).toContain("min-h-11");
  });

  it("reads in Tagalog once Tagalog is picked", () => {
    setLang("tl");
    render(<SiteFooter />);
    const menu = screen.getByRole("navigation", { name: "Menu ng site" });
    expect(within(menu).getByRole("link", { name: "Unang pahina" })).toHaveAttribute("href", "/");
  });
});
