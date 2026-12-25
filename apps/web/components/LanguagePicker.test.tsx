/**
 * Behaviors (plan 014 F, SPEC.md 6.1.1): the picker at the top.
 * - it shows EN on a first visit and names the language to a screen reader
 * - it opens a list of the two languages, each in its own name, with the
 *   current one pressed; picking one switches, closes, and returns focus
 * - Escape and a tap outside close it with nothing changed
 * - every control is at least 44px tall
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { LanguagePicker } from "./LanguagePicker";

beforeEach(() => {
  localStorage.clear();
  document.documentElement.lang = "en";
});

describe("LanguagePicker", () => {
  it("switches to Tagalog and back", async () => {
    const user = userEvent.setup();
    render(<LanguagePicker />);
    const button = screen.getByRole("button", { name: "Language: English" });
    expect(button).toHaveTextContent("EN");
    expect(button).toHaveClass("h-11");
    expect(button).toHaveAttribute("aria-expanded", "false");
    await user.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("button", { name: "English" })).toHaveAttribute("aria-pressed", "true");
    const tagalog = screen.getByRole("button", { name: "Tagalog" });
    expect(tagalog).toHaveAttribute("lang", "tl");
    expect(tagalog).toHaveClass("min-h-11");
    await user.click(tagalog);
    expect(document.documentElement.lang).toBe("tl");
    const after = screen.getByRole("button", { name: "Wika: Tagalog" });
    expect(after).toHaveTextContent("TL");
    expect(after).toHaveFocus();
    expect(screen.queryByRole("button", { name: "English" })).toBeNull();
  });

  it("closes on Escape, back on its button, and on a tap outside", async () => {
    const user = userEvent.setup();
    render(
      <>
        <LanguagePicker />
        <p>outside</p>
      </>,
    );
    const button = screen.getByRole("button", { name: "Language: English" });
    await user.click(button);
    await user.tab();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("button", { name: "Tagalog" })).toBeNull();
    expect(button).toHaveFocus();
    await user.click(button);
    await user.click(screen.getByText("outside"));
    expect(screen.queryByRole("button", { name: "Tagalog" })).toBeNull();
    expect(document.documentElement.lang).toBe("en");
  });
});
