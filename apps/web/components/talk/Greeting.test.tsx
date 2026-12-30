/**
 * Behaviors (plan 029): the greeting beside the round button, "Talk to me".
 * - it comes a moment after the button (1.2s), says "Talk to me" or "Kausapin mo ako", and goes by
 *   itself after 8 seconds
 * - it is inside the button, so a press on it is a press on the button; the button keeps its own
 *   name and its 56px, and a screen reader is not told the greeting
 * - it is shown once per load of the site: a new page's button does not greet again
 * - it is never shown on a device that has opened the chat before, and opening the chat puts it
 *   away and is remembered
 * - a browser that refuses storage still gets the greeting, and nothing breaks
 */
import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setLang } from "@/lib/i18n";
import { GREETING_AFTER_MS, GREETING_FOR_MS, MET_KEY, resetGreeting } from "./Greeting";
import { resetMarks, setTalkOpen, setTalkReady } from "./marks";
import TalkButton from "./TalkButton";

const button = () => screen.getByRole("button", { name: /^(Talk to Piso|Kausapin si Piso)$/ });
const greeting = () => document.querySelector<HTMLElement>("[data-talk-greets]");
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
  localStorage.clear();
  setLang("en");
  resetMarks();
  resetGreeting();
  setTalkReady(true);
});
afterEach(() => {
  act(() => {
    resetMarks();
    resetGreeting();
  });
  vi.useRealTimers();
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe("the greeting beside the round button", () => {
  it("comes a moment after the button, inside it, and goes by itself", () => {
    render(<TalkButton />);
    expect(greeting()).toBeNull();
    wait(GREETING_AFTER_MS - 1);
    expect(greeting()).toBeNull();
    wait(1);
    expect(greeting()).toHaveTextContent(/^Talk to me$/);
    // A press on it is a press on the button: it is drawn inside the button, and outside the coin that flips.
    expect(button()).toContainElement(greeting());
    expect(greeting()!.closest("[data-piso]")).toBeNull();
    wait(GREETING_FOR_MS - 1);
    expect(greeting()).not.toBeNull();
    wait(1);
    expect(greeting()).toBeNull();
    expect([GREETING_AFTER_MS, GREETING_FOR_MS]).toEqual([1200, 8000]);
  });

  it("leaves the button its own name, and is not said by a screen reader", () => {
    render(<TalkButton />);
    wait(GREETING_AFTER_MS);
    expect(greeting()).toHaveAttribute("aria-hidden", "true");
    expect(button()).toHaveAccessibleName("Talk to Piso");
    // Out of the button's own box: the button stays 56px and round.
    expect(greeting()).toHaveClass("absolute");
    expect(button()).toHaveClass("size-14");
  });

  it("says it in Tagalog, in the owner's words", () => {
    setLang("tl");
    render(<TalkButton />);
    wait(GREETING_AFTER_MS);
    expect(greeting()).toHaveTextContent(/^Kausapin mo ako$/);
  });

  it("greets once per load: the next page's button does not greet again", () => {
    const first = render(<TalkButton />);
    wait(GREETING_AFTER_MS);
    expect(greeting()).not.toBeNull();
    first.unmount();
    render(<TalkButton />);
    wait(GREETING_AFTER_MS + GREETING_FOR_MS);
    expect(greeting()).toBeNull();
  });

  it("still greets on the next page if the first page was left before the greeting came", () => {
    const first = render(<TalkButton />);
    wait(GREETING_AFTER_MS - 200);
    first.unmount();
    render(<TalkButton />);
    wait(GREETING_AFTER_MS);
    expect(greeting()).not.toBeNull();
  });

  it("is put away when the chat opens, which is remembered on this device", () => {
    render(<TalkButton />);
    wait(GREETING_AFTER_MS);
    expect(greeting()).not.toBeNull();
    expect(localStorage.getItem(MET_KEY)).toBeNull();
    act(() => setTalkOpen(true));
    expect(greeting()).toBeNull();
    expect(localStorage.getItem(MET_KEY)).toBe("1");
    act(() => setTalkOpen(false));
    wait(GREETING_AFTER_MS + GREETING_FOR_MS);
    expect(greeting()).toBeNull();
  });

  it("is never shown on a device that has opened the chat before", () => {
    localStorage.setItem(MET_KEY, "1");
    render(<TalkButton />);
    wait(GREETING_AFTER_MS + GREETING_FOR_MS);
    expect(greeting()).toBeNull();
  });

  it("is shown, and nothing breaks, in a browser that refuses storage", () => {
    const boom = () => {
      throw new Error("blocked");
    };
    vi.stubGlobal("localStorage", { getItem: boom, setItem: boom, removeItem: boom, clear: () => undefined });
    render(<TalkButton />);
    wait(GREETING_AFTER_MS);
    expect(greeting()).not.toBeNull();
    act(() => setTalkOpen(true));
    expect(greeting()).toBeNull();
  });
});
