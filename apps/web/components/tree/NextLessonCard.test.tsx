/**
 * Behaviors:
 * - the card names the next lesson with its part and minutes, and links to it
 *   with a link named "Go to lesson"; XP is off the main screens (D42)
 * - with no next lesson it shows an all-done state and no link
 */
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LESSON_ID, MOCK_TREE } from "@/lib/api/fixtures";
import { NextLessonCard } from "./NextLessonCard";

describe("NextLessonCard", () => {
  it("names the next lesson and links to it", () => {
    const unit = MOCK_TREE.units[0];
    render(<NextLessonCard next={{ unit, lesson: unit.lessons[0] }} />);
    expect(screen.getByText("Placeholder: the dinner at Capitan Tiago's")).toBeInTheDocument();
    expect(screen.getByText(/4 min/)).toBeInTheDocument();
    expect(screen.queryByText(/XP/)).toBeNull();
    expect(screen.getByText("Part one: Ibarra's return")).toBeInTheDocument();
    const link = screen.getByRole("link", { name: "Go to lesson" });
    expect(link).toHaveAttribute("href", `/lesson/${LESSON_ID}`);
  });

  it("shows an all-done state when there is no next lesson", () => {
    render(<NextLessonCard next={null} />);
    expect(screen.getByText("All caught up")).toBeInTheDocument();
    expect(screen.queryByRole("link")).toBeNull();
  });
});
