/**
 * Behaviors (plan 014 E): the one main button on home.
 * - Start reading before the first lesson is done, Continue reading after,
 *   linking to the current lesson
 * - nothing when no lesson is current
 */
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MOCK_TREE } from "@/lib/api/fixtures";
import { ReadingBar } from "./ReadingBar";

const unit = MOCK_TREE.units[0];
const next = { unit, lesson: unit.lessons[0] };

describe("ReadingBar", () => {
  it.each([
    [false, "Start reading"],
    [true, "Continue reading"],
  ])("started: %s", (started, name) => {
    render(<ReadingBar next={next} started={started} />);
    expect(screen.getByRole("link", { name })).toHaveAttribute("href", `/lesson/${unit.lessons[0].id}`);
  });

  it("shows nothing with no current lesson", () => {
    const { container } = render(<ReadingBar next={null} started />);
    expect(container).toBeEmptyDOMElement();
  });
});
