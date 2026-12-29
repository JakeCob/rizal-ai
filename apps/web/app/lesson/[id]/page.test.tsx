/**
 * Behaviors (plan 021): the lesson page reads the quiz deep link.
 * - /lesson/<id> opens on the story, as before
 * - /lesson/<id>?quiz=1 opens on the first question, with no story and no choice screen
 * - any other value of quiz is the story
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMockClient } from "@/lib/api/client";
import { LESSON_ID } from "@/lib/api/fixtures";
import { setLang } from "@/lib/i18n";
import LessonPage from "./page";

let mock = createMockClient(0);
vi.mock("@/lib/api", () => ({ getApiClient: () => mock }));
const nav = vi.hoisted(() => ({ query: "" }));
vi.mock("next/navigation", () => ({
  useParams: () => ({ id: "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d" }),
  useSearchParams: () => new URLSearchParams(nav.query),
  usePathname: () => "/lesson/0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d",
}));

function open(query = "") {
  nav.query = query;
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <LessonPage />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  setLang("en");
  mock = createMockClient(0);
  window.scrollTo = vi.fn();
  Element.prototype.scrollIntoView = vi.fn();
});

describe("the lesson page", () => {
  it("uses the fixture's lesson id", () => {
    expect(LESSON_ID).toBe("0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d");
  });

  it("opens on the story", async () => {
    open();
    expect(await screen.findByRole("button", { name: "hapunan" })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Word bank" })).toBeNull();
  });

  it("opens on the first question with ?quiz=1", async () => {
    open("quiz=1");
    expect(await screen.findByRole("group", { name: "Word bank" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Check" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "hapunan" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "You have read this chapter." })).toBeNull();
  });

  it("treats any other value as the story", async () => {
    open("quiz=0");
    expect(await screen.findByRole("button", { name: "hapunan" })).toBeInTheDocument();
  });
});
