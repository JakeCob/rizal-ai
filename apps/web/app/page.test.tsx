/**
 * Behaviors (plan 017): the home address.
 * - a first-time visitor sees the landing page, not the contents
 * - a returning learner sees the contents, not the landing page
 * - a learner from before the landing page existed (a chapter already read,
 *   nothing stored) is taken to the contents and remembered
 * - "See all the chapters" opens the contents on the same address
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMockClient } from "@/lib/api/client";
import { MOCK_TREE } from "@/lib/api/fixtures";
import { setLang } from "@/lib/i18n";
import { forgetVisit, hasVisited, markVisited } from "@/lib/visit";
import HomePage from "./page";

let mock = createMockClient(0);
vi.mock("@/lib/api", () => ({ getApiClient: () => mock }));

function open() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <HomePage />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  forgetVisit();
  setLang("en");
  mock = createMockClient(0);
});

describe("home", () => {
  it("shows a first-time visitor the landing page", async () => {
    open();
    expect(screen.getByRole("heading", { level: 2, name: /Meet the national hero, José Rizal/ })).toBeInTheDocument();
    await screen.findAllByRole("link", { name: "Start reading" });
    expect(screen.queryByText("0 of 1 chapters read")).toBeNull();
  });

  it("shows a returning learner the contents", async () => {
    markVisited();
    open();
    expect((await screen.findAllByText("0 of 1 chapters read")).length).toBeGreaterThan(0);
    expect(screen.queryByRole("heading", { level: 2, name: /Meet the national hero, José Rizal/ })).toBeNull();
  });

  it("gives the contents the same menu and a logo that goes back to the front page", async () => {
    markVisited();
    open();
    await screen.findAllByText("0 of 1 chapters read");
    expect(screen.getByRole("link", { name: "RizalAI" })).toHaveAttribute("href", "/about");
    const menu = screen.getByRole("navigation", { name: "Sections of the site" });
    expect(within(menu).getAllByRole("link").map((l) => [l.textContent, l.getAttribute("href")])).toEqual([
      ["Works", "/about#works"],
      ["Life", "/about#life"],
      ["Talk", "/about#talk"],
      ["Quiz", "/"],
      ["Contact", "/about#contact"],
    ]);
  });

  it("takes a learner who already read a chapter to the contents and remembers them", async () => {
    const tree = structuredClone(MOCK_TREE);
    tree.units[0].lessons[0].status = "done";
    mock = { ...mock, getTree: async () => tree };
    open();
    expect((await screen.findAllByText("1 of 1 chapters read")).length).toBeGreaterThan(0);
    expect(hasVisited()).toBe(true);
  });

  it("opens the contents from the landing page's link to all chapters", async () => {
    const user = userEvent.setup();
    open();
    const all = screen.getByRole("link", { name: "See all the chapters" });
    all.addEventListener("click", (e) => e.preventDefault());
    await user.click(all);
    expect((await screen.findAllByText("0 of 1 chapters read")).length).toBeGreaterThan(0);
  });

  it("links from the contents to the page about RizalAI", async () => {
    markVisited();
    open();
    expect(await screen.findByRole("link", { name: "About RizalAI" })).toHaveAttribute("href", "/about");
  });
});
