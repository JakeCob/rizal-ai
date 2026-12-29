/**
 * Behaviors (plan 019, the quiz is optional):
 * - The story plays to its last line with no exercise in between.
 * - After the last line the learner is told the chapter is read, and chooses:
 *   take the quiz, or go on to the next chapter.
 * - Reaching that screen records the chapter as read, once, and tells the page.
 * - With no next chapter the second choice goes back to the contents.
 * - "Take the quiz" starts the first exercise.
 * - If the record cannot be saved, the screen says so and the choices stay.
 * - The passage card ("In Rizal's voice") is on this screen, so a reader who
 *   skips the quiz still sees Rizal's own words.
 */
import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Runner } from "./Runner";
import type { ApiClient } from "@/lib/api/client";
import { MOCK_LESSON, MOCK_TREE, MOCK_USER } from "@/lib/api/fixtures";
import { MOCK_REFLECTION } from "@/lib/api/fixtures.reflection";

function fakeApi(over: Partial<ApiClient> = {}): ApiClient {
  return {
    getTree: vi.fn(async () => MOCK_TREE),
    getLesson: vi.fn(async () => MOCK_LESSON),
    getMe: vi.fn(async () => MOCK_USER),
    getReflection: vi.fn(async () => MOCK_REFLECTION),
    postAttempt: vi.fn(async () => ({ correct: true, hearts: 5 })),
    markRead: vi.fn(async (id: string) => ({ lesson_id: id, streak_count: 1 })),
    completeLesson: vi.fn(),
    getReviewDue: vi.fn(async () => ({ items: [] })),
    postReviewAnswer: vi.fn(),
    ...over,
  };
}

function renderRunner(api: ApiClient, props: Partial<React.ComponentProps<typeof Runner>> = {}) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <Runner lesson={MOCK_LESSON} api={api} {...props} />
    </QueryClientProvider>,
  );
}

async function readStory(user: ReturnType<typeof userEvent.setup>) {
  for (let i = 0; i < MOCK_LESSON.vignette.length; i++) {
    expect(screen.queryByRole("group", { name: /word bank/i })).toBeNull();
    await user.click(screen.getByRole("button", { name: /continue/i }));
  }
}

describe("the end of the story", () => {
  it("offers the quiz or the next chapter, and records the chapter as read once", async () => {
    const user = userEvent.setup();
    const api = fakeApi();
    const onRead = vi.fn();
    renderRunner(api, { nextHref: "/lesson/next-id", onRead });
    expect(api.markRead).not.toHaveBeenCalled();
    await readStory(user);

    expect(screen.getByRole("heading", { level: 1, name: /you have read this chapter/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /take the quiz/i })).toHaveTextContent("6");
    expect(screen.getByRole("link", { name: /next chapter/i })).toHaveAttribute("href", "/lesson/next-id");
    expect(screen.getByText(/the quiz is optional/i)).toBeInTheDocument();
    await waitFor(() => expect(onRead).toHaveBeenCalledTimes(1));
    expect(api.markRead).toHaveBeenCalledTimes(1);
    expect(api.markRead).toHaveBeenCalledWith(MOCK_LESSON.id);
    expect(api.completeLesson).not.toHaveBeenCalled();
    await waitFor(() => expect(document.querySelector("[data-read]")).toHaveAttribute("data-read", "saved"));
  });

  it("goes back to the contents when there is no next chapter", async () => {
    const user = userEvent.setup();
    renderRunner(fakeApi());
    await readStory(user);
    expect(screen.queryByRole("link", { name: /next chapter/i })).toBeNull();
    expect(screen.getByRole("link", { name: /back to contents/i })).toHaveAttribute("href", "/chapters");
  });

  it("starts the first exercise from Take the quiz", async () => {
    const user = userEvent.setup();
    renderRunner(fakeApi());
    await readStory(user);
    await user.click(screen.getByRole("button", { name: /take the quiz/i }));
    expect(screen.getByText("There are many guests tonight.")).toBeInTheDocument();
    expect(screen.getByRole("group", { name: /word bank/i })).toBeInTheDocument();
  });

  it("says so when the record cannot be saved, and keeps both choices", async () => {
    const user = userEvent.setup();
    const api = fakeApi({ markRead: vi.fn(async () => Promise.reject(new Error("offline"))) });
    renderRunner(api, { nextHref: "/lesson/next-id" });
    await readStory(user);
    expect(await screen.findByText(/could not be saved/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /take the quiz/i })).toBeEnabled();
    expect(screen.getByRole("link", { name: /next chapter/i })).toBeInTheDocument();
  });

  it("shows the passage card, so a reader who skips the quiz still sees Rizal's words", async () => {
    const user = userEvent.setup();
    renderRunner(fakeApi());
    await readStory(user);
    expect(await screen.findByText(/in rizal's voice/i)).toBeInTheDocument();
  });

  it("has no quiz button when the lesson has no exercise to play", async () => {
    const user = userEvent.setup();
    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <Runner lesson={{ ...MOCK_LESSON, exercises: [] }} api={fakeApi()} />
      </QueryClientProvider>,
    );
    for (let i = 0; i < MOCK_LESSON.vignette.length; i++) await user.click(screen.getByRole("button", { name: /continue/i }));
    expect(screen.getByRole("heading", { level: 1, name: /you have read this chapter/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /take the quiz/i })).toBeNull();
  });
});

describe("starting at the quiz (plan 021)", () => {
  it("opens on the first exercise, with no story and no choice, and does not mark the chapter read", async () => {
    const api = fakeApi();
    renderRunner(api, { startAtQuiz: true });
    expect(screen.getByRole("group", { name: /word bank/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Check" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "hapunan" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "You have read this chapter." })).toBeNull();
    expect(api.markRead).not.toHaveBeenCalled();
  });

  it("posts the attempt on Check, as in a quiz reached through the story", async () => {
    const user = userEvent.setup();
    const api = fakeApi();
    renderRunner(api, { startAtQuiz: true });
    const first = MOCK_LESSON.exercises[0];
    const bank = screen.getByRole("group", { name: /word bank/i });
    const tokens = first.exercise.type === "comprehension_mc" ? [] : first.exercise.answer_tokens;
    for (const token of tokens) {
      const tile = Array.from(bank.querySelectorAll("button")).find((b) => b.textContent === token && !b.disabled)!;
      await user.click(tile);
    }
    await user.click(screen.getByRole("button", { name: "Check" }));
    await waitFor(() => expect(api.postAttempt).toHaveBeenCalledWith(expect.objectContaining({ exercise_id: first.id, correct: true })));
  });

  it("starts on the story without the prop", () => {
    renderRunner(fakeApi());
    expect(screen.getByRole("button", { name: "hapunan" })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: /word bank/i })).toBeNull();
  });

  it("closes at the quiz page, where it was started", () => {
    renderRunner(fakeApi(), { startAtQuiz: true });
    expect(screen.getByRole("link", { name: "Close lesson" })).toHaveAttribute("href", "/quiz");
  });

  it("closes at the contents when it was started from the story", () => {
    renderRunner(fakeApi());
    expect(screen.getByRole("link", { name: "Close lesson" })).toHaveAttribute("href", "/chapters");
  });

  it("ends with a link back to the quizzes, not to the contents", async () => {
    const user = userEvent.setup();
    const api = fakeApi({ completeLesson: vi.fn(() => new Promise<never>(() => {})) });
    const first = MOCK_LESSON.exercises[0];
    renderRunner(api, { startAtQuiz: true, lesson: { ...MOCK_LESSON, exercises: [first] } });
    const bank = screen.getByRole("group", { name: /word bank/i });
    const tokens = first.exercise.type === "comprehension_mc" ? [] : first.exercise.answer_tokens;
    for (const token of tokens) {
      const tile = Array.from(bank.querySelectorAll("button")).find((b) => b.textContent === token && !b.disabled)!;
      await user.click(tile);
    }
    await user.click(screen.getByRole("button", { name: "Check" }));
    await user.click(await screen.findByRole("button", { name: "Continue" }));
    expect(await screen.findByRole("heading", { name: "Lesson complete" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to quizzes" })).toHaveAttribute("href", "/quiz");
    expect(screen.queryByRole("link", { name: "Back to contents" })).toBeNull();
  });
});
