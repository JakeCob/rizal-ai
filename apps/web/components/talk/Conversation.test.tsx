/**
 * Behaviors (plan 023): the conversation inside the chat, on any client that speaks the stand-in's protocol.
 * - 32: one live region, the conversation: in the page and empty before the first message, with no
 *   live region inside it; "Writing an answer", a failure, "resting" and the warning are ordinary
 *   entries of it; the hint for an empty conversation is outside it
 * - 22: a question shows at once, then "Writing an answer", then the answer, whole, as a new entry
 * - 25: every entry starts with who speaks, and a quote has spoken words before and after it
 * - 24: a quote that passed the check is set apart, in its passage's language, with its source in a
 *   cite; a quote that failed the check is plain text with none of that
 * - 26: "Where this comes from" lists the answer's passages with source and language, its button is
 *   tied to its answer, and the opened panel is not announced a second time
 * - 27: a warning first, the answer only after agreeing; a declined answer says so; after the
 *   choice the focus is in the text box
 * - 30: a failure offers "Try again", which asks the same question and puts the focus in the text box
 * - 28: "resting" gives no answer and the text box stays usable
 * - 32: the conversation scrolls to a new entry only if the reader was at its end; the reader's
 *   own question is always brought into view
 * - 31: nothing of a conversation reaches the browser's storage
 * - 33: in Tagalog every word of the chat's own is Tagalog, and the quote stays Spanish
 * - 19: the window around it is a dialog with a name and a description
 */
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setLang } from "@/lib/i18n";
import { en } from "@/lib/i18n/en";
import { tl } from "@/lib/i18n/tl";
import { SAMPLE_PASSAGE_TEXT, SAMPLE_QUOTE, createStandIn } from "@/lib/talk/standin";
import { readThread, resetThread } from "@/lib/talk/thread";
import type { TalkAnswer, TalkClient, TalkReply, TalkRequest } from "@/lib/talk/types";
import { Chat } from "./Chat";
import { resetMarks } from "./marks";
import TalkButton from "./TalkButton";
import TalkWindow from "./TalkWindow";

const PASSAGE = { id: "p1", text: "Capitán Tiago daba una cena en Binondo.", source: "Noli Me Tángere, chapter 1", language: "es" as const };
const SECOND = { id: "p2", text: "Ang hindi magmahal sa sariling wika.", source: "A poem, in Tagalog", language: "tl" as const };
const ANSWER: TalkAnswer = {
  text: "He wrote that Tiago daba una cena, and all of Manila came.",
  quotes: [{ text: "daba una cena", passage_id: "p1" }],
  passages: [PASSAGE, SECOND],
};
const answered = (answer: TalkAnswer = ANSWER): TalkReply => ({ status: "answered", answer });

/** A client that answers only when the test says so, and keeps every request it was given. */
function byHand() {
  const asked: { request: TalkRequest; answer: (reply: TalkReply) => void; fail: () => void }[] = [];
  const client: TalkClient = {
    ask: (request) =>
      new Promise<TalkReply>((answer, fail) => {
        asked.push({ request, answer, fail: () => fail(new Error("no answer")) });
      }),
  };
  return { client, asked };
}

/** Settle a request and let the reply reach the store and the screen. */
async function reply(settle: () => void) {
  await act(async () => {
    settle();
    for (let i = 0; i < 5; i += 1) await Promise.resolve();
  });
}

const log = () => screen.getByRole("log", { name: "Conversation" });
const box = () => screen.getByRole("textbox", { name: "Your question" });
const sendButton = () => screen.getByRole("button", { name: "Send" });
/** The entries of the conversation, in order, as the words each one holds. */
const entries = () => [...log().children].map(words);

/** Every piece of text in an element, with one space between pieces, as a reader meets them. */
function words(el: Element): string {
  const pieces: string[] = [];
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) pieces.push(walk.currentNode.textContent ?? "");
  return pieces.join(" ").replace(/\s+/g, " ").trim();
}

/** Type a question and send it with the Send button. */
async function ask(user: ReturnType<typeof userEvent.setup>, text: string) {
  await user.type(box(), text);
  await user.click(sendButton());
}

beforeEach(() => {
  document.documentElement.lang = "en";
});

afterEach(() => {
  act(() => {
    resetThread();
    resetMarks();
  });
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("the conversation before the first message", () => {
  it("is in the page and empty, and the hint for it is outside it", () => {
    render(<Chat />);
    expect(log()).toBeEmptyDOMElement();
    const hint = screen.getByText(en.talkEmpty);
    expect(log()).not.toContainElement(hint);
    // Between the label and the conversation, so it is read in that order.
    expect(document.getElementById("talk-label")!.compareDocumentPosition(hint) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(hint.compareDocumentPosition(log()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("credits the coin's photograph under the hint: whose it is, what was changed, and its license (D52)", () => {
    render(<Chat />);
    // The license asks for the photographer's name, a way to the picture and to the license, and the changes named.
    const photo = screen.getByRole("link", { name: "Photo of the coin by John Alan Elson, cropped and brightened (opens in a new tab)" });
    expect(photo).toHaveAttribute("href", "https://commons.wikimedia.org/wiki/File:Philngc1pisoobv.jpg");
    const license = screen.getByRole("link", { name: "CC BY-SA 4.0 (opens in a new tab)" });
    expect(license).toHaveAttribute("href", "https://creativecommons.org/licenses/by-sa/4.0/");
    for (const link of [photo, license]) {
      expect(link).toHaveAttribute("target", "_blank");
      expect(link).toHaveAttribute("rel", "noopener noreferrer");
      // The hint lets a press through to the conversation under it; the links take theirs.
      expect(link).toHaveClass("pointer-events-auto");
    }
    // What is seen is the words alone; "(opens in a new tab)" is in the name a screen reader says.
    expect(photo).toHaveTextContent(/^Photo of the coin by John Alan Elson, cropped and brightened$/);
    expect(license).toHaveTextContent(/^CC BY-SA 4.0$/);
    // One fine line, after the hint and before the conversation, and none of it under the label, which a small
    // phone with its keyboard up needs every line for.
    const line = photo.closest("p")!;
    expect(line).toBe(license.closest("p"));
    expect(screen.getByText(en.talkEmpty).compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(line.compareDocumentPosition(log()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(document.getElementById("talk-label")!.parentElement).not.toContainElement(line);
    // In a window too short for the hint the line is gone, not merely unseen: a hidden link would still take the focus.
    expect(line.className).toMatch(/max-height:24rem\)\]:hidden/);
  });

  it("loses the hint and the credit with the first question", async () => {
    const { client } = byHand();
    act(() => resetThread({ client }));
    const user = userEvent.setup();
    render(<Chat />);
    await ask(user, "Who was Maria Clara?");
    expect(screen.queryByText(en.talkEmpty)).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("says the answers are samples only while the stand-in answers", () => {
    const view = render(<Chat />);
    expect(screen.getByText(en.talkSampleNote)).toBeInTheDocument();
    view.unmount();
    act(() => resetThread({ client: byHand().client }));
    render(<Chat />);
    expect(screen.queryByText(en.talkSampleNote)).toBeNull();
    expect(document.getElementById("talk-label")).toHaveTextContent(en.talkLabel);
  });
});

describe("a question and its answer", () => {
  it("shows Piso's coin beside each of Piso's entries, rocking only while an answer is being written (plan 029)", async () => {
    const { client, asked } = byHand();
    act(() => resetThread({ client }));
    const user = userEvent.setup();
    render(<Chat />);
    await ask(user, "Who was Capitan Tiago?");
    const [mine, writing] = [...log().children];
    // The reader's own entry has no coin.
    expect(mine.querySelector("[data-piso]")).toBeNull();
    const coin = writing.querySelector("[data-piso]")!;
    expect(coin).toHaveAttribute("aria-hidden", "true");
    expect(coin.querySelector("img")).toHaveAttribute("alt", "");
    // Beside the speaker's name, with no speech mark of its own at this size.
    expect(coin.parentElement).toHaveTextContent("Piso, AI as Rizal");
    expect(coin.querySelector("svg")).toBeNull();
    expect(coin).toHaveAttribute("data-piso-talks");
    // Three dots after "Writing an answer", for the eye only.
    const dots = writing.querySelector("[data-talk-dots]")!;
    expect(dots).toHaveAttribute("aria-hidden", "true");
    expect(dots.children).toHaveLength(3);
    expect(dots.textContent).toBe("");

    await reply(() => asked[0].answer(answered()));
    const answer = log().children[1];
    // The answer has just come in: its coin rocks a few times more and stops, as if Piso said it.
    expect(answer.querySelector("[data-piso]")).toHaveAttribute("data-piso-talks", "once");
    expect(answer.querySelector("[data-talk-dots]")).toBeNull();
  });

  it("does not rock the coin of an answer that was already there when the chat is put up (plan 029)", async () => {
    const { client, asked } = byHand();
    act(() => resetThread({ client }));
    const user = userEvent.setup();
    const first = render(<Chat />);
    await ask(user, "Who was Capitan Tiago?");
    await reply(() => asked[0].answer(answered()));
    first.unmount();
    render(<Chat />);
    const coin = log().children[1].querySelector("[data-piso]");
    expect(coin).not.toBeNull();
    expect(coin).not.toHaveAttribute("data-piso-talks");
  });

  it("shows the question at once, then that an answer is being written, then the answer whole", async () => {
    const { client, asked } = byHand();
    act(() => resetThread({ client }));
    const user = userEvent.setup();
    render(<Chat />);
    await ask(user, "Who was Capitan Tiago?");
    expect(entries()).toEqual(["You Who was Capitan Tiago?", "Piso, AI as Rizal Writing an answer"]);
    expect(box()).toHaveValue("");
    const writing = log().children[1];

    await reply(() => asked[0].answer(answered()));
    expect(entries()).toEqual([
      "You Who was Capitan Tiago?",
      "Piso, AI as Rizal He wrote that Tiago Rizal's own words begin. daba una cena Rizal's own words end. Noli Me Tángere, chapter 1 , and all of Manila came. Where this comes from",
    ]);
    // The answer is a new entry, added whole with its speaker, not words poured into the line that said "writing":
    // a screen reader speaks what is added to a live region, and this way it speaks the speaker with the answer.
    expect(writing.isConnected).toBe(false);
    expect(screen.queryByText(en.talkWriting)).toBeNull();
  });

  it("starts every entry with who speaks: the reader, or Piso", async () => {
    const { client, asked } = byHand();
    act(() => resetThread({ client }));
    const user = userEvent.setup();
    render(<Chat />);
    await ask(user, "One");
    await reply(() => asked[0].answer(answered()));
    await ask(user, "Two spoiler");
    await reply(() => asked[1].answer({ status: "spoiler_warning" }));
    await ask(user, "Three");
    await reply(() => asked[2].fail());
    await ask(user, "Four");
    await reply(() => asked[3].answer({ status: "resting" }));
    await ask(user, "Five");
    expect(readThread().turns.map((turn) => turn.state)).toEqual(["answered", "warning", "failed", "resting", "writing"]);
    const speakers = [...log().children].map((entry) => entry.firstElementChild!.textContent);
    expect(speakers).toEqual(["You", "Piso, AI as Rizal", "You", "Piso, AI as Rizal", "You", "Piso, AI as Rizal", "You", "Piso, AI as Rizal", "You", "Piso, AI as Rizal"]);
    // In words on the screen, not only for a screen reader.
    for (const entry of log().children) expect(entry.firstElementChild).not.toHaveClass("sr-only");
  });

  it("has no live region inside the conversation, whatever it holds", async () => {
    const { client, asked } = byHand();
    act(() => resetThread({ client }));
    const user = userEvent.setup();
    render(<Chat />);
    await ask(user, "One");
    await reply(() => asked[0].answer(answered()));
    await user.click(screen.getByRole("button", { name: "Where this comes from" }));
    await ask(user, "Two");
    await reply(() => asked[1].answer({ status: "spoiler_warning" }));
    await ask(user, "Three");
    await reply(() => asked[2].fail());
    await ask(user, "Four");
    await reply(() => asked[3].answer({ status: "resting" }));
    await ask(user, "Five");
    expect(log().children).toHaveLength(10);
    expect(log().querySelector('[role="status"], [role="alert"], [role="log"]')).toBeNull();
    // The one exception is "off", on the opened passages, which keeps them from being read out unasked.
    expect([...log().querySelectorAll("[aria-live]")].map((el) => el.getAttribute("aria-live"))).toEqual(["off"]);
    // One live region in the whole chat speaks the conversation: the log itself.
    expect(document.querySelectorAll('[role="log"]')).toHaveLength(1);
  });

  it("keeps a question's line breaks and shows its words as text, never as markup", async () => {
    const { client } = byHand();
    act(() => resetThread({ client }));
    render(<Chat />);
    const user = userEvent.setup();
    await user.click(box());
    await user.paste("First line\n<b>second</b>");
    await user.click(sendButton());
    const question = log().children[0].lastElementChild!;
    expect(question.textContent).toBe("First line\n<b>second</b>");
    expect(question).toHaveClass("whitespace-pre-wrap");
    expect(question.querySelector("b")).toBeNull();
  });
});

describe("a quote of Rizal's in an answer", () => {
  it("is set apart as on the voice card, in its passage's language, with spoken words around it and its source in a cite", async () => {
    const { client, asked } = byHand();
    act(() => resetThread({ client }));
    const user = userEvent.setup();
    render(<Chat />);
    await ask(user, "Who was Capitan Tiago?");
    await reply(() => asked[0].answer(answered()));
    const mark = within(log()).getByRole("mark");
    expect(mark.tagName).toBe("MARK");
    expect(mark).toHaveTextContent("daba una cena");
    expect(mark).toHaveAttribute("lang", "es");
    expect(mark).toHaveAttribute("data-passage-id", "p1");
    expect(mark).toHaveClass("bg-highlight", "font-serif", "italic");
    expect(mark.previousElementSibling).toHaveTextContent("Rizal's own words begin.");
    expect(mark.previousElementSibling).toHaveClass("sr-only");
    expect(mark.nextElementSibling).toHaveTextContent("Rizal's own words end.");
    expect(mark.nextElementSibling).toHaveClass("sr-only");
    const cite = log().querySelector("cite")!;
    expect(cite).toHaveTextContent("Noli Me Tángere, chapter 1");
    expect(mark.parentElement!.nextElementSibling).toBe(cite);
  });

  it("is plain text of the character's when it failed the check: no mark, no spoken words, no source", async () => {
    const { client, asked } = byHand();
    act(() => resetThread({ client }));
    const user = userEvent.setup();
    render(<Chat />);
    await ask(user, "Who was Capitan Tiago?");
    // "all of Manila came" is in the answer and not in the passage it names: the check drops it.
    await reply(() =>
      asked[0].answer(
        answered({
          ...ANSWER,
          quotes: [
            { text: "all of Manila came", passage_id: "p1" },
            { text: "daba una cena", passage_id: "p1" },
          ],
        }),
      ),
    );
    const marks = within(log()).getAllByRole("mark");
    expect(marks.map((mark) => mark.textContent)).toEqual(["daba una cena"]);
    const failed = within(log()).getByText(/all of Manila came/);
    expect(failed.tagName).toBe("SPAN");
    expect(failed.closest("mark")).toBeNull();
    expect(log().querySelectorAll("cite")).toHaveLength(1);
    expect(log().textContent!.match(/Rizal's own words begin\./g)).toHaveLength(1);
    expect(log().textContent!.match(/Rizal's own words end\./g)).toHaveLength(1);
  });

  it("shows an answer with no quote that passed as the character's words alone", async () => {
    const { client, asked } = byHand();
    act(() => resetThread({ client }));
    const user = userEvent.setup();
    render(<Chat />);
    await ask(user, "Who was Capitan Tiago?");
    await reply(() => asked[0].answer(answered({ ...ANSWER, quotes: [{ text: "all of Manila came", passage_id: "p1" }] })));
    expect(within(log()).queryByRole("mark")).toBeNull();
    expect(log().querySelector("cite")).toBeNull();
    expect(log()).not.toHaveTextContent("Rizal's own words");
    expect(log()).toHaveTextContent("He wrote that Tiago daba una cena, and all of Manila came.");
  });
});

describe("where an answer comes from", () => {
  it("is a closed disclosure on every answer, tied to its own answer", async () => {
    const { client, asked } = byHand();
    act(() => resetThread({ client }));
    const user = userEvent.setup();
    render(<Chat />);
    await ask(user, "One");
    await reply(() => asked[0].answer(answered()));
    await ask(user, "Two");
    await reply(() => asked[1].answer(answered({ ...ANSWER, text: "A second answer, with no quote.", quotes: [] })));
    const buttons = screen.getAllByRole("button", { name: "Where this comes from" });
    expect(buttons).toHaveLength(2);
    for (const button of buttons) {
      expect(button).toHaveAttribute("aria-expanded", "false");
      expect(button).toHaveClass("min-h-11");
    }
    expect(buttons[0]).toHaveAccessibleDescription(/^He wrote that Tiago/);
    expect(buttons[1]).toHaveAccessibleDescription("A second answer, with no quote.");
    expect(log()).not.toHaveTextContent(PASSAGE.text);
  });

  it("lists the passages when opened, each with its source and its language, and is not announced again", async () => {
    const { client, asked } = byHand();
    act(() => resetThread({ client }));
    const user = userEvent.setup();
    render(<Chat />);
    await ask(user, "One");
    await reply(() => asked[0].answer(answered()));
    const button = screen.getByRole("button", { name: "Where this comes from" });
    await user.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    const panel = document.getElementById(button.getAttribute("aria-controls")!)!;
    expect(log()).toContainElement(panel);
    expect(panel).toHaveAttribute("aria-live", "off");
    const items = within(panel).getAllByRole("listitem");
    expect(items).toHaveLength(2);
    const first = within(items[0]).getByText(PASSAGE.text);
    expect(first).toHaveAttribute("lang", "es");
    expect(within(items[0]).getByText(PASSAGE.source).tagName).toBe("CITE");
    expect(within(items[0]).getByText(PASSAGE.source)).not.toHaveAttribute("lang");
    expect(within(items[1]).getByText(SECOND.text)).toHaveAttribute("lang", "tl");
    expect(within(items[1]).getByText(SECOND.source).tagName).toBe("CITE");
    // The focus is still on the button that opened it.
    expect(button).toHaveFocus();
    await user.click(button);
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(log()).not.toHaveTextContent(PASSAGE.text);
  });
});

describe("opening where an answer comes from at the foot of the window", () => {
  /** jsdom lays nothing out: the log is a window from 100 to 400px, the button's top is at 380, and the list ends at `listFoot`. */
  function boxes(listFoot: number) {
    const at = (top: number, bottom: number) => ({ top, bottom, left: 0, right: 0, width: 0, height: bottom - top, x: 0, y: top, toJSON: () => ({}) });
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      if (this.getAttribute("role") === "log") return at(100, 400);
      if (this.tagName === "UL") return at(420, listFoot);
      if (this.tagName === "BUTTON") return at(380, 424);
      return at(0, 0);
    });
    const written: number[] = [];
    Object.defineProperty(log(), "scrollTop", { configurable: true, get: () => 50, set: (next: number) => void written.push(next) });
    return written;
  }

  async function answeredOnce() {
    const { client, asked } = byHand();
    act(() => resetThread({ client }));
    const user = userEvent.setup();
    render(<Chat />);
    await ask(user, "One");
    await reply(() => asked[0].answer(answered()));
    return user;
  }

  it("scrolls the conversation just far enough to show the end of the passages", async () => {
    const user = await answeredOnce();
    const written = boxes(600);
    await user.click(screen.getByRole("button", { name: "Where this comes from" }));
    // The list ends 200px under the window's foot, and 8px of air: from 50 to 258.
    expect(written).toEqual([258]);
  });

  it("never scrolls the button that was pressed off the top: long passages are read from their start", async () => {
    const user = await answeredOnce();
    const written = boxes(1500);
    await user.click(screen.getByRole("button", { name: "Where this comes from" }));
    // The button can rise 272px (from 380 to 8px under the window's top at 100), no more.
    expect(written).toEqual([322]);
  });

  it("leaves the conversation alone when the passages already fit", async () => {
    const user = await answeredOnce();
    const written = boxes(390);
    await user.click(screen.getByRole("button", { name: "Where this comes from" }));
    expect(written).toEqual([]);
  });
});

describe("a warning before a chapter not yet read", () => {
  it("shows with two choices and no answer; agreeing asks again, and the focus is in the text box", async () => {
    const { client, asked } = byHand();
    act(() => resetThread({ client }));
    const user = userEvent.setup();
    render(<Chat />);
    await ask(user, "How does it end?");
    await reply(() => asked[0].answer({ status: "spoiler_warning" }));
    expect(entries()[1]).toBe("Piso, AI as Rizal The answer tells what happens in a chapter you have not read yet. Show the answer Do not show it");
    const show = screen.getByRole("button", { name: "Show the answer" });
    expect(show).toHaveAccessibleDescription("How does it end?");
    expect(show).toHaveClass("min-h-11");
    expect(screen.getByRole("button", { name: "Do not show it" })).toHaveClass("min-h-11");

    await user.click(show);
    expect(box()).toHaveFocus();
    expect(asked).toHaveLength(2);
    expect(asked[1].request).toMatchObject({ question: "How does it end?", allow_spoilers: true });
    expect(entries()[1]).toBe("Piso, AI as Rizal Writing an answer");
    expect(screen.queryByRole("button", { name: "Show the answer" })).toBeNull();
    await reply(() => asked[1].answer(answered()));
    expect(box()).toHaveFocus();
    expect(entries()[1]).toMatch(/^Piso, AI as Rizal He wrote that Tiago/);
  });

  it("gives no answer when declined, says so, and the focus is in the text box", async () => {
    const { client, asked } = byHand();
    act(() => resetThread({ client }));
    const user = userEvent.setup();
    render(<Chat />);
    await ask(user, "How does it end?");
    await reply(() => asked[0].answer({ status: "spoiler_warning" }));
    await user.click(screen.getByRole("button", { name: "Do not show it" }));
    expect(box()).toHaveFocus();
    expect(asked).toHaveLength(1);
    expect(entries()).toEqual(["You How does it end?", "Piso, AI as Rizal The answer was not shown."]);
    expect(screen.queryByRole("button", { name: "Show the answer" })).toBeNull();
  });

  it("cannot be agreed to while another answer is on its way: the button says so and stays, and can be declined", async () => {
    const { client, asked } = byHand();
    act(() => resetThread({ client }));
    const user = userEvent.setup();
    render(<Chat />);
    await ask(user, "How does it end?");
    await reply(() => asked[0].answer({ status: "spoiler_warning" }));
    await ask(user, "Another question");
    const show = screen.getByRole("button", { name: "Show the answer" });
    expect(show).toHaveAttribute("aria-disabled", "true");
    expect(show).not.toBeDisabled();
    expect(screen.getByRole("button", { name: "Do not show it" })).not.toHaveAttribute("aria-disabled");
    await user.click(show);
    // Nothing happened, so the focus stays where the reader put it.
    expect(show).toHaveFocus();
    expect(asked).toHaveLength(2);
    expect(readThread().turns.map((turn) => turn.state)).toEqual(["warning", "writing"]);
    await user.click(screen.getByRole("button", { name: "Do not show it" }));
    expect(readThread().turns.map((turn) => turn.state)).toEqual(["skipped", "writing"]);
    expect(box()).toHaveFocus();
  });
});

describe("an answer that does not arrive", () => {
  it("says so and offers Try again, which asks the same question and puts the focus in the text box", async () => {
    const { client, asked } = byHand();
    act(() => resetThread({ client }));
    const user = userEvent.setup();
    render(<Chat />);
    await ask(user, "Who was Elias?");
    await reply(() => asked[0].fail());
    expect(entries()).toEqual(["You Who was Elias?", "Piso, AI as Rizal The answer did not arrive. Try again"]);
    const again = screen.getByRole("button", { name: "Try again" });
    expect(again).toHaveAccessibleDescription("Who was Elias?");
    expect(again).toHaveClass("min-h-11");

    await user.click(again);
    expect(box()).toHaveFocus();
    expect(asked).toHaveLength(2);
    expect(asked[1].request.question).toBe("Who was Elias?");
    expect(entries()).toEqual(["You Who was Elias?", "Piso, AI as Rizal Writing an answer"]);
    await reply(() => asked[1].answer(answered()));
    expect(box()).toHaveFocus();
    expect(entries()[1]).toMatch(/^Piso, AI as Rizal He wrote that Tiago/);
  });

  it("keeps what the reader has typed since, and Try again while another answer is on its way does nothing", async () => {
    const { client, asked } = byHand();
    act(() => resetThread({ client }));
    const user = userEvent.setup();
    render(<Chat />);
    await ask(user, "Who was Elias?");
    await reply(() => asked[0].fail());
    await ask(user, "Second question");
    await user.type(box(), "half typed");
    const again = screen.getByRole("button", { name: "Try again" });
    expect(again).toHaveAttribute("aria-disabled", "true");
    expect(again).not.toBeDisabled();
    await user.click(again);
    expect(again).toHaveFocus();
    expect(asked).toHaveLength(2);

    await reply(() => asked[1].answer(answered()));
    expect(again).not.toHaveAttribute("aria-disabled");
    await user.click(again);
    expect(box()).toHaveFocus();
    expect(box()).toHaveValue("half typed");
    expect(asked[2].request.question).toBe("Who was Elias?");
  });
});

describe("the chat resting", () => {
  it("says so as the character's entry, gives no answer, and the text box stays usable", async () => {
    const { client, asked } = byHand();
    act(() => resetThread({ client }));
    const user = userEvent.setup();
    render(<Chat />);
    await ask(user, "One more");
    await reply(() => asked[0].answer({ status: "resting" }));
    expect(entries()).toEqual(["You One more", "Piso, AI as Rizal The chat is resting for today. It opens again tomorrow."]);
    expect(box()).toBeEnabled();
    expect(box()).not.toHaveAttribute("readonly");
    expect(box()).toHaveFocus();
    await user.type(box(), "Still here");
    expect(box()).toHaveValue("Still here");
    expect(sendButton()).not.toHaveAttribute("aria-disabled");
    await user.click(sendButton());
    expect(asked).toHaveLength(2);
  });
});

describe("scrolling the conversation", () => {
  /**
   * jsdom lays nothing out, so the log is given a size here: 300px of window, 100px for every entry and 400px
   * more for every answer. Its height is counted from what is in it at that moment, as a browser's is, so a
   * reading taken before an entry comes and one taken after differ.
   */
  function layout(scrollTop: number, entryTop: number | ((entry: HTMLElement) => number) = 100_000) {
    const state = { scrollTop };
    const el = log();
    Object.defineProperty(el, "scrollHeight", {
      configurable: true,
      get: () => el.querySelectorAll("[data-says]").length * 100 + el.querySelectorAll('[data-state="answered"]').length * 400,
    });
    Object.defineProperty(el, "clientHeight", { configurable: true, get: () => 300 });
    Object.defineProperty(el, "scrollTop", { configurable: true, get: () => state.scrollTop, set: (next: number) => void (state.scrollTop = next) });
    vi.spyOn(HTMLElement.prototype, "offsetTop", "get").mockImplementation(function (this: HTMLElement) {
      return typeof entryTop === "number" ? entryTop : entryTop(this);
    });
    return state;
  }

  async function oneAnswered() {
    const hand = byHand();
    act(() => resetThread({ client: hand.client }));
    const user = userEvent.setup();
    render(<Chat />);
    await ask(user, "One");
    await reply(() => hand.asked[0].answer(answered()));
    return { ...hand, user };
  }

  it("follows a new entry when the reader was at the end", async () => {
    const { asked, user } = await oneAnswered();
    await ask(user, "Two");
    // Four entries and one answer: 800px in a window of 300, so 500 is the end.
    const state = layout(500);
    await reply(() => asked[1].answer(answered()));
    expect(state.scrollTop).toBe(900);
  });

  it("counts a reader within a few px of the end as at the end", async () => {
    const { asked, user } = await oneAnswered();
    await ask(user, "Two");
    const state = layout(480);
    await reply(() => asked[1].answer(answered()));
    expect(state.scrollTop).toBe(900);
  });

  it("stays where the reader is when the reader had scrolled up", async () => {
    const { asked, user } = await oneAnswered();
    await ask(user, "Two");
    const state = layout(250);
    await reply(() => asked[1].answer(answered()));
    expect(state.scrollTop).toBe(250);
  });

  it("puts the start of an answer taller than the window at the top, so it is read from its first word", async () => {
    const { asked, user } = await oneAnswered();
    await ask(user, "Two");
    const state = layout(500, 620);
    await reply(() => asked[1].answer(answered()));
    // 8px above the entry's top, not the end (900).
    expect(state.scrollTop).toBe(612);
  });

  it("follows a reader who is still where the chat put them, also short of the end: a window too low for one question", async () => {
    const { asked, user } = await oneAnswered();
    // The question is put 8px under the window's top and the "writing" line is below the window's foot,
    // so the reader is not at the end (500), and has not moved either.
    const state = layout(0, (entry) => (entry.dataset.says === "you" ? 108 : 220));
    await ask(user, "Two");
    expect(state.scrollTop).toBe(100);
    await reply(() => asked[1].answer(answered()));
    expect(state.scrollTop).toBe(212);
  });

  it("does not follow a reader who moved from where the chat put them, even by a little", async () => {
    const { asked, user } = await oneAnswered();
    const state = layout(0, (entry) => (entry.dataset.says === "you" ? 108 : 220));
    await ask(user, "Two");
    state.scrollTop = 60;
    await reply(() => asked[1].answer(answered()));
    expect(state.scrollTop).toBe(60);
  });

  it("always brings the reader's own question into view, also from further up", async () => {
    const { user } = await oneAnswered();
    // Two entries and one answer: 600px, and the reader is at the top.
    const state = layout(0);
    await user.type(box(), "Two");
    expect(state.scrollTop).toBe(0);
    await user.click(sendButton());
    expect(state.scrollTop).toBe(500);
  });

  it("shows the end of a conversation that is already there when the chat is put up", async () => {
    const hand = byHand();
    act(() => resetThread({ client: hand.client }));
    const user = userEvent.setup();
    const first = render(<Chat />);
    await ask(user, "One");
    await reply(() => hand.asked[0].answer(answered()));
    first.unmount();
    const written: number[] = [];
    vi.spyOn(HTMLElement.prototype, "offsetTop", "get").mockReturnValue(100_000);
    vi.spyOn(Element.prototype, "scrollHeight", "get").mockReturnValue(900);
    vi.spyOn(Element.prototype, "clientHeight", "get").mockReturnValue(300);
    vi.spyOn(Element.prototype, "scrollTop", "set").mockImplementation((next: number) => void written.push(next));
    render(<Chat />);
    expect(written).toEqual([600]);
  });
});

describe("the browser's storage (behavior 31)", () => {
  it("gets nothing of a conversation: not a question, an answer, a warning or a failure", async () => {
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    const cookie = vi.spyOn(Document.prototype, "cookie", "set");
    const { client, asked } = byHand();
    act(() => resetThread({ client }));
    const user = userEvent.setup();
    render(<Chat />);
    await ask(user, "One");
    await reply(() => asked[0].answer(answered()));
    await user.click(screen.getByRole("button", { name: "Where this comes from" }));
    await ask(user, "Two");
    await reply(() => asked[1].answer({ status: "spoiler_warning" }));
    await user.click(screen.getByRole("button", { name: "Show the answer" }));
    await reply(() => asked[2].fail());
    await user.click(screen.getByRole("button", { name: "Try again" }));
    await reply(() => asked[3].answer(answered()));
    await user.type(box(), "half typed");
    expect(readThread().turns).toHaveLength(2);
    expect(setItem).not.toHaveBeenCalled();
    expect(cookie).not.toHaveBeenCalled();
    expect(localStorage).toHaveLength(0);
    expect(sessionStorage).toHaveLength(0);
    // The spies do see a write when there is one.
    localStorage.setItem("probe", "1");
    expect(setItem).toHaveBeenCalledTimes(1);
    localStorage.clear();
  });
});

describe("in Tagalog", () => {
  afterEach(() => {
    act(() => setLang("en"));
    localStorage.clear();
  });

  it("has every word of the chat's own in Tagalog, and the quote stays in Spanish", async () => {
    act(() => {
      setLang("tl");
      resetThread({ client: createStandIn({ delayMs: 0 }) });
    });
    const user = userEvent.setup();
    render(<Chat />);
    expect(document.getElementById("talk-label")).toHaveTextContent(tl.talkLabel);
    expect(screen.getByText(tl.talkSampleNote)).toBeInTheDocument();
    expect(screen.getByText(tl.talkEmpty)).toBeInTheDocument();
    const conversation = screen.getByRole("log", { name: tl.talkLog });
    const text = screen.getByRole("textbox", { name: tl.talkBox });
    expect(text).toHaveAttribute("placeholder", tl.talkBoxHint);

    await user.type(text, "Sino si Kapitan Tiago?");
    await user.click(screen.getByRole("button", { name: tl.talkSend }));
    const mark = await within(conversation).findByRole("mark");
    expect(mark).toHaveTextContent(SAMPLE_QUOTE);
    expect(mark).toHaveAttribute("lang", "es");
    expect(mark.previousElementSibling).toHaveTextContent(tl.talkQuoteStart);
    expect(mark.nextElementSibling).toHaveTextContent(tl.talkQuoteEnd);
    expect(conversation.querySelector("cite")).toHaveTextContent(tl.talkSampleSource);
    expect([...conversation.children].map((entry) => entry.firstElementChild!.textContent)).toEqual([tl.talkYou, tl.talkPiso]);
    expect(conversation).toHaveTextContent(tl.talkSampleLead);
    expect(conversation).toHaveTextContent(tl.talkSampleTail);

    const sources = screen.getByRole("button", { name: tl.talkSources });
    await user.click(sources);
    expect(within(conversation).getByText(SAMPLE_PASSAGE_TEXT)).toHaveAttribute("lang", "es");

    await user.type(text, "May spoiler ba?");
    await user.click(screen.getByRole("button", { name: tl.talkSend }));
    expect(await screen.findByText(tl.talkSpoiler)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: tl.talkSpoilerSkip }));
    expect(screen.getByText(tl.talkSpoilerSkipped)).toBeInTheDocument();

    await user.type(text, "error ito");
    await user.click(screen.getByRole("button", { name: tl.talkSend }));
    expect(await screen.findByText(tl.talkFailed)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: tl.talkRetry })).toBeInTheDocument();

    // Not one of the chat's English words is left on the screen.
    const all = document.body.textContent!;
    for (const english of [en.talkLabel, en.talkSampleNote, en.talkYou + " ", en.talkPiso, en.talkSources, en.talkSpoilerSkipped, en.talkFailed, en.talkRetry, en.talkSend, en.talkQuoteStart]) {
      expect(all).not.toContain(english);
    }
  });
});

describe("the window around the conversation", () => {
  function stubMedia(width: number, height: number) {
    vi.stubGlobal("matchMedia", (query: string) => {
      const clauses = [...query.matchAll(/\((min|max)-(width|height):\s*([\d.]+)(px|rem)\)/g)];
      const matches =
        clauses.length > 0 &&
        clauses.every(([, bound, side, n, unit]) => {
          const have = side === "width" ? width : height;
          const want = Number(n) * (unit === "rem" ? 16 : 1);
          return bound === "min" ? have >= want : have <= want;
        });
      return { matches, media: query, addEventListener: () => undefined, removeEventListener: () => undefined };
    });
  }

  it.each([
    ["the sheet", 390, 664, "sheet"],
    ["the small window", 1280, 800, "corner"],
  ] as const)("%s is a dialog with a name and a description, and a conversation in it is spoken by one log", async (_, width, height, form) => {
    stubMedia(width, height);
    act(() => resetThread({ client: createStandIn({ delayMs: 0 }) }));
    const user = userEvent.setup();
    render(
      <>
        <main>
          <TalkButton />
        </main>
        <TalkWindow />
      </>,
    );
    await user.click(screen.getByRole("button", { name: "Talk to Piso" }));
    const dialog = await screen.findByRole("dialog", { name: "Talk to Piso" });
    expect(dialog).toHaveAttribute("data-form", form);
    expect(dialog).toHaveAccessibleDescription(en.talkLabel);
    const text = within(dialog).getByRole("textbox", { name: "Your question" });
    expect(text).toHaveAccessibleDescription(en.talkLabel);
    // The label comes before the conversation.
    const conversation = within(dialog).getByRole("log", { name: "Conversation" });
    expect(document.getElementById("talk-label")!.compareDocumentPosition(conversation) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    await user.type(text, "Who was Capitan Tiago?");
    await user.click(within(dialog).getByRole("button", { name: "Send" }));
    expect(await within(conversation).findByRole("mark")).toHaveTextContent(SAMPLE_QUOTE);
    await waitFor(() => expect(text).toHaveFocus());
    expect(within(dialog).getAllByRole("log")).toHaveLength(1);
    expect(dialog.querySelectorAll('[role="status"], [role="alert"]')).toHaveLength(0);
  });
});
