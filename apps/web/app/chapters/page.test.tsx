/**
 * Behaviors (plan 017): the contents page, at /chapters.
 * - it shows the contents
 * - its logo goes to the front page, and from 1024px its header has the same
 *   menu, each entry a page of its own (plan 021)
 * - the menu at its foot is there at every width, in the page's footer as on every other page (plan 022),
 *   and its Home goes to the front page
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMockClient } from "@/lib/api/client";
import { setLang } from "@/lib/i18n";
import ChaptersPage from "./page";

const mock = createMockClient(0);
vi.mock("@/lib/api", () => ({ getApiClient: () => mock }));

function open() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ChaptersPage />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  setLang("en");
});

describe("the contents page", () => {
  it("shows the contents", async () => {
    open();
    expect((await screen.findAllByText("0 of 1 chapters read")).length).toBeGreaterThan(0);
  });

  it("has a logo that goes to the front page and the same menu", async () => {
    open();
    await screen.findAllByText("0 of 1 chapters read");
    expect(screen.getByRole("link", { name: "RizalAI" })).toHaveAttribute("href", "/");
    const menu = screen.getByRole("navigation", { name: "Pages of the site" });
    expect(within(menu).getAllByRole("link").map((l) => [l.textContent, l.getAttribute("href")])).toEqual([
      ["Works", "/works"],
      ["Life", "/life"],
      ["Talk", "/talk"],
      ["Quiz", "/quiz"],
      ["Contact", "/contact"],
    ]);
  });

  it("has the menu at its foot, with Home going to the front page", async () => {
    open();
    const foot = await screen.findByRole("navigation", { name: "Site menu" });
    // The same band as on every other page (plan 022): the page's footer, not a part of the contents column.
    expect(screen.getByRole("contentinfo")).toContainElement(foot);
    expect(screen.getByRole("main")).not.toContainElement(foot);
    expect(within(foot).getAllByRole("link").map((l) => [l.textContent, l.getAttribute("href")])).toEqual([
      ["Home", "/"],
      ["Works", "/works"],
      ["Life", "/life"],
      ["Talk", "/talk"],
      ["Quiz", "/quiz"],
      ["Contact", "/contact"],
    ]);
  });
});
