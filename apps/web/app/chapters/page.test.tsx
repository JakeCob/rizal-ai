/**
 * Behaviors (plan 017): the contents page, at /chapters.
 * - it shows the contents
 * - its logo goes to the front page, and from 1024px its header has the same
 *   menu, each entry leading to that place on the front page
 * - the link at its foot goes to the front page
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
    const menu = screen.getByRole("navigation", { name: "Sections of the site" });
    expect(within(menu).getAllByRole("link").map((l) => [l.textContent, l.getAttribute("href")])).toEqual([
      ["Works", "/#works"],
      ["Life", "/#life"],
      ["Talk", "/#talk"],
      ["Quiz", "/chapters"],
      ["Contact", "/#contact"],
    ]);
  });

  it("links from its foot to the front page", async () => {
    open();
    expect(await screen.findByRole("link", { name: "About RizalAI" })).toHaveAttribute("href", "/");
  });
});
