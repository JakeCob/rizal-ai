/**
 * Behaviors (plan 021): the menu in the header bar.
 * - five ordinary links, the same on every page: Works, Life, Talk, Quiz, Contact, each to its own page
 * - the entry for the page being read says so (aria-current="page"), and no other does
 */
import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { setLang } from "@/lib/i18n";
import { SiteNav } from "./SiteNav";

const nav = vi.hoisted(() => ({ pathname: "/" as string | null }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.pathname }));

beforeEach(() => {
  localStorage.clear();
  setLang("en");
  nav.pathname = "/";
});

describe("the menu in the header", () => {
  it("links to the five pages", () => {
    render(<SiteNav />);
    const menu = screen.getByRole("navigation", { name: "Pages of the site" });
    expect(within(menu).getAllByRole("link").map((l) => [l.textContent, l.getAttribute("href")])).toEqual([
      ["Works", "/works"],
      ["Life", "/life"],
      ["Talk", "/talk"],
      ["Quiz", "/quiz"],
      ["Contact", "/contact"],
    ]);
  });

  it("marks no entry on the front page", () => {
    render(<SiteNav />);
    for (const link of screen.getAllByRole("link")) expect(link).not.toHaveAttribute("aria-current");
  });

  it.each(["/works", "/life", "/talk", "/quiz", "/contact"])("marks only the entry for %s as the current page", (path) => {
    nav.pathname = path;
    render(<SiteNav />);
    const current = screen.getAllByRole("link").filter((l) => l.getAttribute("aria-current") === "page");
    expect(current.map((l) => l.getAttribute("href"))).toEqual([path]);
  });

  it("is named in Tagalog once Tagalog is picked", () => {
    setLang("tl");
    render(<SiteNav />);
    expect(screen.getByRole("navigation", { name: "Mga pahina ng site" })).toBeInTheDocument();
  });
});
