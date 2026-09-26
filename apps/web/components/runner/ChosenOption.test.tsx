/**
 * Behavior (plan 013 review): the chosen multiple-choice option is outlined
 * in the primary blue in light and in the lighter primary-text in dark,
 * where the blue reads only 2.71:1 on the card (pinned in contrast.test.ts).
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { MOCK_LESSON } from "@/lib/api/fixtures";
import { ExerciseView } from "./ExerciseView";

describe("the chosen option", () => {
  it("carries the light and dark outline classes", async () => {
    const user = userEvent.setup();
    const mc = MOCK_LESSON.exercises.find((e) => e.exercise.type === "comprehension_mc");
    if (!mc) throw new Error("no multiple choice in the fixture");
    render(<ExerciseView exercise={mc.exercise} disabled={false} onResponse={vi.fn()} />);
    const option = screen.getAllByRole("radio")[0];
    await user.click(option);
    expect(option).toHaveClass("border-primary", "dark:border-primary-text");
  });
});
