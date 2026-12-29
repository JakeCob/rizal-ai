/**
 * Behaviors (plan 017): the home address is the front page, for everyone.
 * - a first-time visitor sees the front page, with "Start reading"
 * - a learner who has read a chapter sees the same page, with "Continue reading"
 * - the contents are not on this address
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMockClient } from "@/lib/api/client";
import { MOCK_TREE } from "@/lib/api/fixtures";
import { setLang } from "@/lib/i18n";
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
  setLang("en");
  mock = createMockClient(0);
});

describe("the home address", () => {
  it("shows a first-time visitor the front page", async () => {
    open();
    expect(screen.getByRole("heading", { level: 1, name: "Meet the national hero of the Philippines, José Rizal." })).toBeInTheDocument();
    expect(await screen.findAllByRole("link", { name: "Start reading" })).toHaveLength(2);
    expect(screen.queryByText("0 of 1 chapters read")).toBeNull();
  });

  it("shows a learner who has read a chapter the same page, ready to continue", async () => {
    const tree = structuredClone(MOCK_TREE);
    tree.units[0].lessons[0].status = "done";
    mock = { ...mock, getTree: async () => tree };
    open();
    expect(screen.getByRole("heading", { level: 1, name: "Meet the national hero of the Philippines, José Rizal." })).toBeInTheDocument();
    expect((await screen.findAllByRole("link", { name: "Continue reading" })).length).toBeGreaterThan(0);
    expect(screen.queryByText("1 of 1 chapters read")).toBeNull();
  });
});
