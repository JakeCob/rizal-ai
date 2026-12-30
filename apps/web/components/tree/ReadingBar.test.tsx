/**
 * Behaviors (plan 014 E): the one main button on home.
 * - Start reading before the first lesson is done, Continue reading after,
 *   linking to the current lesson
 * - nothing when no lesson is current
 * - plan 023: the bar's height is written down beside it as a sticky offset, for the chat's round
 *   button, which rides on the bar; it is the sum of the bar's own parts (the browser test
 *   e2e/talk.spec.ts measures the two against each other)
 */
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { printButton } from "@/components/ui/print-button";
import { MOCK_TREE } from "@/lib/api/fixtures";
import { ON_READING_BAR, ReadingBar } from "./ReadingBar";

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

  it("gives its height as a sticky offset made of its own parts", () => {
    // The double rule on top (3px), the padding above (pt-3), the button (min-h-13) and the padding below.
    expect(ON_READING_BAR).toBe("bottom-[calc(3px+0.75rem+3.25rem+max(1rem,env(safe-area-inset-bottom)))]");
    const { container } = render(<ReadingBar next={next} started={false} />);
    expect(container.firstElementChild).toHaveClass("rule-double-top", "pt-3", "pb-[max(1rem,env(safe-area-inset-bottom))]", "sticky", "bottom-0", "z-10");
    expect(printButton()).toContain("min-h-13");
  });
});
