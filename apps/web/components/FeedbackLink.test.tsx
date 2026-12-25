/**
 * Behaviors (plan 014 E, SPEC.md 5): a feedback link is reachable from home
 * and the end of a lesson. It opens in a new tab, so a lesson is never lost.
 */
import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { FeedbackLink } from "./FeedbackLink";

it("opens the feedback page in a new tab and says so", () => {
  render(<FeedbackLink />);
  const link = screen.getByRole("link", { name: "Send feedback (opens in a new tab)" });
  expect(link).toHaveAttribute("href", "https://github.com/JakeCob/rizal-ai/issues/new");
  expect(link).toHaveAttribute("target", "_blank");
  expect(link).toHaveAttribute("rel", "noopener noreferrer");
});
