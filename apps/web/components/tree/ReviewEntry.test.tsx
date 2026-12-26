/**
 * Behaviors (plan 014 D): with hearts gone, home is the way into review.
 * - nothing shows while loading, on an error, or with nothing due
 * - otherwise it says how many exercises are due and links to /practice
 * - the API lists at most ten, so ten reads as "10 or more"
 */
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ReviewEntry } from "./ReviewEntry";

describe("ReviewEntry", () => {
  it.each([undefined, 0])("shows nothing for %s", (due) => {
    const { container } = render(<ReviewEntry due={due} />);
    expect(container).toBeEmptyDOMElement();
  });

  it.each([
    [1, "1 exercise is ready to review."],
    [6, "6 exercises are ready to review."],
    [10, "10 or more exercises are ready to review."],
  ])("counts %s due", (due, text) => {
    render(<ReviewEntry due={due} />);
    expect(screen.getByText(text)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Practice now" })).toHaveAttribute("href", "/practice");
  });
});
