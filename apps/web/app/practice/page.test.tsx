/**
 * Behaviors (plan 014 D):
 * - no hearts on the practice screen
 * - an exercise the API says is no longer due (409) is passed over
 * - any other failure says so and lets the learner try again
 * - opening practice asks for a fresh list, never a cached one
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import { MOCK_LESSON } from "@/lib/api/fixtures";
import PracticePage from "./page";

const api = vi.hoisted(() => ({ getReviewDue: vi.fn(), postReviewAnswer: vi.fn() }));
vi.mock("@/lib/api", () => ({ getApiClient: () => api }));

const items = MOCK_LESSON.exercises.slice(0, 2).map((e) => ({ exercise: e, due_at: "2026-12-25T00:00:00Z", state: "learning", reps: 1 }));

function open(client = new QueryClient({ defaultOptions: { queries: { staleTime: 60_000, retry: false } } })) {
  return { client, ...render(<QueryClientProvider client={client}><PracticePage /></QueryClientProvider>) };
}

async function answerFirst() {
  const user = userEvent.setup();
  await screen.findByText("Review 1 of 2");
  await user.click(within(screen.getByRole("group", { name: /word bank/i })).getByRole("button", { name: "gabi" }));
  await user.click(screen.getByRole("button", { name: /^check$/i }));
  return user;
}

describe("practice", () => {
  beforeEach(() => {
    api.getReviewDue.mockReset().mockResolvedValue({ items });
    api.postReviewAnswer.mockReset();
  });

  it("shows no hearts", async () => {
    open();
    await screen.findByText("Review 1 of 2");
    expect(screen.queryByLabelText(/hearts/i)).toBeNull();
  });

  it("passes over an exercise that is no longer due", async () => {
    api.postReviewAnswer.mockRejectedValue(new ApiError(409, "not due"));
    open();
    await answerFirst();
    expect(await screen.findByText("Review 2 of 2")).toBeInTheDocument();
  });

  it("says when an answer could not be saved, and allows another try", async () => {
    api.postReviewAnswer.mockRejectedValueOnce(new Error("offline")).mockResolvedValue({ correct: false, hearts: 5, session_answered: 1, next_due_at: "", state: "learning" });
    open();
    const user = await answerFirst();
    expect(await screen.findByRole("alert")).toHaveTextContent(/could not be checked/i);
    await user.click(screen.getByRole("button", { name: /^check$/i }));
    expect(await screen.findByRole("status")).toHaveAttribute("data-result", "wrong");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("asks for a fresh list every time it opens", async () => {
    const { client, unmount } = open();
    await screen.findByText("Review 1 of 2");
    unmount();
    api.getReviewDue.mockResolvedValue({ items: items.slice(1) });
    open(client);
    expect(await screen.findByText("Review 1 of 1")).toBeInTheDocument();
  });
});
