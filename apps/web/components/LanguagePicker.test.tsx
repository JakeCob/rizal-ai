/**
 * Behaviors (plan 014 F, SPEC.md 6.1.1): the picker at the top.
 * - it shows EN on a first visit and names the language to a screen reader
 * - it opens a list of the two languages, each in its own name, with the
 *   current one pressed; picking one switches, closes, and returns focus
 * - Escape and a tap outside close it with nothing changed
 * - every control is at least 44px tall
 * - plan 023, behavior 17: the Escape that closes the list is marked as used, so the chat window
 *   behind it stays open; an Escape with the list closed is left alone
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

  it("marks the Escape that closes its list as used, and leaves any other Escape alone", async () => {
    const user = userEvent.setup();
    // What a control further out sees, as the chat window does: whether the key was already used.
    const used: boolean[] = [];
    const listen = (event: KeyboardEvent) => {
      if (event.key === "Escape") used.push(event.defaultPrevented);
    };
    document.addEventListener("keydown", listen);
    try {
      render(<LanguagePicker />);
      const button = screen.getByRole("button", { name: "Language: English" });
      await user.click(button);
      await user.keyboard("{Escape}");
      expect(screen.queryByRole("button", { name: "Tagalog" })).toBeNull();
      expect(used).toEqual([true]);
      // The list is closed now and the focus is still on the picker's button: this Escape is not the picker's.
      expect(button).toHaveFocus();
      await user.keyboard("{Escape}");
      expect(used).toEqual([true, false]);
    } finally {
      document.removeEventListener("keydown", listen);
    }
  });
});
