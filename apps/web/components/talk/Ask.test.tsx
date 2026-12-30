/**
 * Behaviors (plan 023): the chat's text box and its Send button.
 * - 22: Send sends what is typed, empties the box and leaves the focus in the box; a press on Send
 *   never takes the focus out of the box; an empty message is not sent; Send is never switched off
 *   (it says it is unavailable and does nothing), also while an answer is on its way
 * - 23: with a fine pointer (a mouse, so a keyboard with keys) Enter sends and Shift with Enter makes
 *   a new line, never while a letter is being composed; with a coarse pointer (a touch keyboard)
 *   Enter makes a new line and only Send sends; the keyboard's Enter key is labeled to match
 * - 29: over 500 characters nothing is sent, the words stay, the box is marked invalid and a line
 *   tied to the box says why, in a polite region of its own outside the conversation; the count
 *   shows from 400 characters on; there is no maxlength
 */
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { en } from "@/lib/i18n/en";
import { readThread, resetThread, setDraft } from "@/lib/talk/thread";
import type { TalkClient, TalkReply, TalkRequest } from "@/lib/talk/types";
import { Chat, TALK_LABEL_ID } from "./Chat";

/** A client that answers only when the test says so, and keeps every request it was given. */
function byHand() {
  const asked: { request: TalkRequest; answer: (reply: TalkReply) => void }[] = [];
  const client: TalkClient = { ask: (request) => new Promise<TalkReply>((answer) => void asked.push({ request, answer })) };
  return { client, asked };
}

/** The kind of pointer the device says it has: "fine" is a mouse, "coarse" a finger. */
function pointer(kind: "fine" | "coarse") {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query === "(pointer: fine)" && kind === "fine",
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

const log = () => screen.getByRole("log", { name: "Conversation" });
const box = () => screen.getByRole("textbox", { name: "Your question" });
const sendButton = () => screen.getByRole("button", { name: "Send" });
const questions = () => readThread().turns.map((turn) => turn.question);

function start() {
  const hand = byHand();
  act(() => resetThread({ client: hand.client }));
  const user = userEvent.setup();
  render(<Chat />);
  return { ...hand, user };
}

beforeEach(() => {
  document.documentElement.lang = "en";
});

afterEach(() => {
  act(() => resetThread());
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("the Send button", () => {
  it("sends what is typed, trimmed, empties the box and leaves the focus in the box", async () => {
    const { user, asked } = start();
    await user.type(box(), "  Who was Maria Clara?  ");
    await user.click(sendButton());
    expect(questions()).toEqual(["Who was Maria Clara?"]);
    expect(asked).toHaveLength(1);
    expect(box()).toHaveValue("");
    expect(box()).toHaveFocus();
  });

  it("does not take the focus out of the box when pressed, so a phone's keyboard stays up", async () => {
    const { user } = start();
    await user.type(box(), "Who was Maria Clara?");
    const left = vi.fn();
    box().addEventListener("blur", left);
    // The press itself: a browser moves the focus on mousedown unless the page says no.
    expect(fireEvent.mouseDown(sendButton())).toBe(false);
    await user.click(sendButton());
    expect(left).not.toHaveBeenCalled();
    expect(box()).toHaveFocus();
    expect(questions()).toEqual(["Who was Maria Clara?"]);
  });

  it("puts the focus in the box when it was pressed by keyboard", async () => {
    const { user } = start();
    await user.type(box(), "Who was Maria Clara?");
    await user.tab();
    expect(sendButton()).toHaveFocus();
    await user.keyboard(" ");
    expect(questions()).toEqual(["Who was Maria Clara?"]);
    expect(box()).toHaveFocus();
  });

  it("is never switched off: with nothing to send it says so, keeps the focus, and does nothing", async () => {
    const { user, asked } = start();
    expect(sendButton()).toHaveAttribute("aria-disabled", "true");
    expect(sendButton()).not.toBeDisabled();
    expect(sendButton()).toHaveAttribute("type", "submit");
    // In the keyboard's order: the two links of the photograph's credit, the conversation, the text box, Send.
    for (let stop = 0; stop < 5; stop++) await user.tab();
    expect(sendButton()).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(sendButton()).toHaveFocus();
    expect(asked).toHaveLength(0);
    expect(log()).toBeEmptyDOMElement();

    // Only spaces and line breaks are no words either.
    await user.type(box(), "  {Enter} ");
    expect(sendButton()).toHaveAttribute("aria-disabled", "true");
    await user.click(sendButton());
    expect(asked).toHaveLength(0);
    expect(box()).toHaveValue("  \n ");

    await user.type(box(), "now words");
    expect(sendButton()).not.toHaveAttribute("aria-disabled");
  });

  it("says it is unavailable while an answer is on its way, and a second question waits in the box", async () => {
    const { user, asked } = start();
    await user.type(box(), "First");
    await user.click(sendButton());
    await user.type(box(), "Second");
    expect(sendButton()).toHaveAttribute("aria-disabled", "true");
    expect(sendButton()).not.toBeDisabled();
    await user.click(sendButton());
    expect(questions()).toEqual(["First"]);
    expect(box()).toHaveValue("Second");
    expect(box()).toBeEnabled();

    await act(async () => {
      asked[0].answer({ status: "resting" });
      for (let i = 0; i < 5; i += 1) await Promise.resolve();
    });
    expect(sendButton()).not.toHaveAttribute("aria-disabled");
    await user.click(sendButton());
    expect(questions()).toEqual(["First", "Second"]);
  });
});

describe("Enter in the text box", () => {
  it("sends with a fine pointer, and Shift with Enter makes a new line", async () => {
    pointer("fine");
    const { user } = start();
    expect(box()).toHaveAttribute("enterkeyhint", "send");
    await user.type(box(), "First line{Shift>}{Enter}{/Shift}second line");
    expect(box()).toHaveValue("First line\nsecond line");
    expect(questions()).toEqual([]);
    await user.keyboard("{Enter}");
    expect(questions()).toEqual(["First line\nsecond line"]);
    expect(box()).toHaveValue("");
    expect(box()).toHaveFocus();
  });

  it("makes a new line with a coarse pointer: only Send sends", async () => {
    pointer("coarse");
    const { user } = start();
    expect(box()).toHaveAttribute("enterkeyhint", "enter");
    await user.type(box(), "First line{Enter}second line");
    expect(box()).toHaveValue("First line\nsecond line");
    expect(questions()).toEqual([]);
    await user.click(sendButton());
    expect(questions()).toEqual(["First line\nsecond line"]);
  });

  it("makes a new line where the browser cannot say what the pointer is", async () => {
    const { user } = start();
    await user.type(box(), "First line{Enter}");
    expect(box()).toHaveValue("First line\n");
    expect(questions()).toEqual([]);
  });

  it.each([
    ["the browser says a letter is being composed", { key: "Enter", isComposing: true }],
    ["the key is the one an input method sends (229)", { key: "Enter", keyCode: 229 }],
  ])("sends nothing while %s", async (_, init) => {
    pointer("fine");
    const { user } = start();
    await user.type(box(), "Sino si Marí");
    // Not prevented either: the Enter is the input method's, to accept the letter.
    expect(fireEvent.keyDown(box(), init)).toBe(true);
    expect(questions()).toEqual([]);
    expect(box()).toHaveValue("Sino si Marí");
    // The same key with no composing sends, so the test above is about the composing alone.
    expect(fireEvent.keyDown(box(), { key: "Enter" })).toBe(false);
    expect(questions()).toEqual(["Sino si Marí"]);
  });

  it("does nothing with an empty box, and adds no line to it", async () => {
    pointer("fine");
    const { user, asked } = start();
    await user.click(box());
    await user.keyboard("{Enter}");
    expect(box()).toHaveValue("");
    expect(asked).toHaveLength(0);
  });
});

describe("a message over 500 characters", () => {
  const LONG = "a".repeat(501);

  it("is not sent: the words stay, the box is marked, and a line tied to the box says why", async () => {
    const { user, asked } = start();
    expect(box()).not.toHaveAttribute("maxlength");
    expect(box()).not.toHaveAttribute("aria-invalid");
    expect(box()).toHaveAttribute("aria-describedby", TALK_LABEL_ID);
    act(() => setDraft(LONG));
    expect(sendButton()).not.toHaveAttribute("aria-disabled");
    expect(screen.queryByText(en.talkTooLong(500))).toBeNull();

    await user.click(sendButton());
    expect(asked).toHaveLength(0);
    expect(questions()).toEqual([]);
    expect(box()).toHaveValue(LONG);
    expect(box()).toHaveAttribute("aria-invalid", "true");
    expect(box()).toHaveFocus();
    const line = screen.getByText("That is longer than 500 characters. Shorten it, then send it again.");
    expect(box().getAttribute("aria-describedby")!.split(" ")).toEqual([TALK_LABEL_ID, "talk-count", line.id]);
    expect(box()).toHaveAccessibleDescription(`${en.talkLabel} 501 of 500 characters ${en.talkTooLong(500)}`);
  });

  it("says why in a polite region of its own, in the page from the start and outside the conversation", async () => {
    const { user } = start();
    const region = document.getElementById("talk-too-long")!.parentElement!;
    expect(region).toHaveAttribute("aria-live", "polite");
    expect(region).toHaveTextContent("");
    expect(log()).not.toContainElement(region);
    act(() => setDraft(LONG));
    await user.click(sendButton());
    expect(region).toHaveTextContent(en.talkTooLong(500));
    expect(log()).toBeEmptyDOMElement();
  });

  it("is refused by Enter too, and sent once it is short enough, when the line and the mark go", async () => {
    pointer("fine");
    const { user } = start();
    act(() => setDraft(LONG));
    await user.click(box());
    await user.keyboard("{Enter}");
    expect(questions()).toEqual([]);
    expect(box()).toHaveValue(LONG);
    expect(box()).toHaveAttribute("aria-invalid", "true");

    await user.keyboard("{Backspace}");
    expect(box()).toHaveValue("a".repeat(500));
    expect(box()).not.toHaveAttribute("aria-invalid");
    expect(screen.queryByText(en.talkTooLong(500))).toBeNull();
    await user.keyboard("{Enter}");
    expect(questions()).toEqual(["a".repeat(500)]);
  });

  it("does not come back by itself: a text that grows long again is marked only at the next try", async () => {
    const { user } = start();
    act(() => setDraft(LONG));
    await user.click(sendButton());
    expect(box()).toHaveAttribute("aria-invalid", "true");
    act(() => setDraft("short"));
    act(() => setDraft(LONG));
    expect(box()).not.toHaveAttribute("aria-invalid");
    expect(screen.queryByText(en.talkTooLong(500))).toBeNull();
  });
});

describe("the count of characters", () => {
  it("shows from 400 characters on, tied to the box, and counts as the limit does", async () => {
    start();
    act(() => setDraft("a".repeat(399)));
    expect(screen.queryByText(/of 500 characters/)).toBeNull();
    expect(box()).toHaveAttribute("aria-describedby", TALK_LABEL_ID);

    act(() => setDraft("a".repeat(400)));
    const count = screen.getByText("400 of 500 characters");
    expect(count).toHaveAttribute("id", "talk-count");
    expect(box()).toHaveAttribute("aria-describedby", `${TALK_LABEL_ID} talk-count`);
    // Not a live region: it would be read out at every key.
    expect(count.closest("[aria-live]")).toBeNull();
    expect(log()).not.toContainElement(count);

    // An emoji is one character, as the API will count it, though JavaScript's length says two.
    act(() => setDraft("a".repeat(400) + "😀"));
    expect(screen.getByText("401 of 500 characters")).toBeInTheDocument();
    act(() => setDraft("a".repeat(501)));
    expect(screen.getByText("501 of 500 characters")).toHaveClass("text-danger-foreground");
  });
});

describe("the box's height in a browser that cannot size a text box by its content", () => {
  // Safari before 26.2 and Firefox do not know field-sizing; there one line stayed visible of a long question.
  function lines(height: number) {
    vi.spyOn(HTMLTextAreaElement.prototype, "scrollHeight", "get").mockReturnValue(height);
  }

  it("is set from what is typed, and follows when the text grows or is sent", () => {
    vi.stubGlobal("CSS", { supports: () => false });
    lines(24);
    start();
    lines(96);
    act(() => setDraft("one\ntwo\nthree\nfour"));
    // The text's own height (plus the box's borders, which this test's page does not lay out); the class max-h-28 caps it.
    expect(box().style.height).toBe("96px");
    lines(24);
    act(() => setDraft(""));
    expect(box().style.height).toBe("24px");
  });

  it("is left to the browser where the browser can do it", () => {
    vi.stubGlobal("CSS", { supports: (property: string, value: string) => property === "field-sizing" && value === "content" });
    lines(96);
    start();
    act(() => setDraft("one\ntwo\nthree\nfour"));
    expect(box().style.height).toBe("");
  });
});
