/**
 * Behaviors (plan 021): the lesson page reads the quiz deep link.
 * - /lesson/<id> opens on the story, as before
 * - /lesson/<id>?quiz=1 opens on the first question, with no story and no
 *   choice screen, but only for a chapter the contents say is read ("done"):
 *   the quiz follows the story, and a typed address does not skip it
 * - while the contents are still loading, ?quiz=1 keeps the loading skeleton,
 *   so the story never shows and then jumps to a question
 * - if the contents fail, or the chapter is not read, ?quiz=1 is the story
 * - any other value of quiz is the story
 * - the same chapter opened again with a different query starts afresh
 * - the choice is made once per visit: reading the story does not jump to the quiz
 * - a quiz opened this way closes at /quiz
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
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
  const page = () => (
    <QueryClientProvider client={client}>
      <LessonPage />
    </QueryClientProvider>
  );
  const view = render(page());
  /** The same page after a navigation that changed only the query. */
  const go = (next: string) => {
    nav.query = next;
    view.rerender(page());
  };
  return { ...view, go };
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

  it("opens on the first question with ?quiz=1, for a chapter that is read", async () => {
    await mock.markRead(LESSON_ID);
    open("quiz=1");
    expect(await screen.findByRole("group", { name: "Word bank" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Check" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "hapunan" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "You have read this chapter." })).toBeNull();
    // Started from the quiz page, so it closes there.
    expect(screen.getByRole("link", { name: "Close lesson" })).toHaveAttribute("href", "/quiz");
  });

  it("opens on the story with ?quiz=1 when the chapter is not read yet", async () => {
    open("quiz=1");
    expect(await screen.findByRole("button", { name: "hapunan" })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Word bank" })).toBeNull();
    expect(screen.getByRole("link", { name: "Close lesson" })).toHaveAttribute("href", "/chapters");
  });

  it("does not jump to a question when the story, opened with ?quiz=1, has just been read", async () => {
    const user = userEvent.setup();
    const getTree = vi.spyOn(mock, "getTree");
    open("quiz=1");
    await screen.findByRole("button", { name: "hapunan" });
    for (let i = 0; i < 4; i++) await user.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByRole("heading", { name: "You have read this chapter." })).toBeInTheDocument();
    // Reading it marks it read and reloads the contents, which now say "done".
    await vi.waitFor(() => expect(getTree).toHaveBeenCalledTimes(2));
    await act(() => new Promise((resolve) => setTimeout(resolve, 30)));
    expect(screen.getByRole("heading", { name: "You have read this chapter." })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Word bank" })).toBeNull();
  });

  it("keeps the loading skeleton with ?quiz=1 until the contents say whether the chapter is read", async () => {
    await mock.markRead(LESSON_ID);
    const getTree = mock.getTree;
    let answer = () => {};
    mock.getTree = () => new Promise<void>((resolve) => (answer = resolve)).then(getTree);
    const getLesson = vi.spyOn(mock, "getLesson");
    open("quiz=1");
    // The lesson itself has arrived; the contents have not.
    await vi.waitFor(() => expect(getLesson).toHaveBeenCalled());
    await getLesson.mock.results[0].value;
    await act(() => new Promise((resolve) => setTimeout(resolve, 30)));
    expect(screen.getByLabelText("Loading lesson")).toHaveAttribute("aria-busy", "true");
    expect(screen.queryByRole("button", { name: "hapunan" })).toBeNull();
    expect(screen.queryByRole("group", { name: "Word bank" })).toBeNull();
    answer();
    expect(await screen.findByRole("group", { name: "Word bank" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "hapunan" })).toBeNull();
  });

  it("does not wait on the contents without ?quiz=1", async () => {
    mock.getTree = () => new Promise(() => {});
    open();
    expect(await screen.findByRole("button", { name: "hapunan" })).toBeInTheDocument();
  });

  it("opens on the story with ?quiz=1 when the contents cannot be loaded", async () => {
    await mock.markRead(LESSON_ID);
    mock.getTree = () => Promise.reject(new Error("offline"));
    open("quiz=1");
    expect(await screen.findByRole("button", { name: "hapunan" })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Word bank" })).toBeNull();
  });

  it("starts afresh when the same chapter is opened again without ?quiz=1", async () => {
    await mock.markRead(LESSON_ID);
    const { go } = open("quiz=1");
    expect(await screen.findByRole("group", { name: "Word bank" })).toBeInTheDocument();
    go("");
    expect(await screen.findByRole("button", { name: "hapunan" })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Word bank" })).toBeNull();
  });

  it("treats any other value as the story", async () => {
    open("quiz=0");
    expect(await screen.findByRole("button", { name: "hapunan" })).toBeInTheDocument();
  });
});
