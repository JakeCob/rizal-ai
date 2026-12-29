/**
 * Behaviors (plan 023, behaviors 24 and 25; non-negotiable 1): the one part
 * that sets Rizal's words apart inside generated text, for the voice card
 * and for the chat.
 * - for the voice card nothing changes: with no extras the output is what
 *   the card drew before the part was shared, element for element (a mark
 *   with role "mark", data-passage-id and the same classes, plain spans
 *   between), so the layout gate's picture of the card stays as it is
 * - the chat asks for more: words only a screen reader speaks before and
 *   after the quote, the passage's language on the mark, and the source in a
 *   cite right after the quote. An answer's text then reads in this order:
 *   words before, opening words, quote, closing words, source, words after
 * - the spoken words and the source are outside the mark, so they are not
 *   read in the quote's language, and the spoken words are never shown
 * - the spoken words stay with their line when a conversation scrolls: they
 *   sit with the mark in a positioned span of the quote's own
 * - each extra is given by itself; every place a quote stands gets them
 * - a quote of no words marks nothing
 */
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Quoted, type QuoteSpan } from "./Quoted";
import { ReflectionCard } from "./ReflectionCard";
import { ES_PASSAGE_ID, MOCK_REFLECTION } from "@/lib/api/fixtures.reflection";

const MARK_CLASSES = "rounded bg-highlight px-0.5 font-serif italic text-highlight-foreground";

/**
 * The card's highlight as it was before plan 023, copied here unchanged. It
 * is the measure for "nothing changes": the shared part must draw the same
 * elements for the same text and spans.
 */
function asBefore(text: string, spans: { text: string; passage_id: string }[]): React.ReactNode[] {
  const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (spans.length === 0) return [text];
  const pattern = new RegExp(`(${spans.map((s) => escapeRegExp(s.text)).join("|")})`, "g");
  const byText = new Map(spans.map((s) => [s.text, s.passage_id]));
  return text.split(pattern).map((part, i) => {
    const passageId = byText.get(part);
    return passageId ? (
      <mark key={i} role="mark" data-passage-id={passageId} className="rounded bg-highlight px-0.5 font-serif italic text-highlight-foreground">
        {part}
      </mark>
    ) : (
      <span key={i}>{part}</span>
    );
  });
}

const html = (node: React.ReactNode): string => {
  const { container, unmount } = render(<p>{node}</p>);
  const out = container.innerHTML;
  unmount();
  return out;
};

describe("for the voice card, with no extras", () => {
  const reflection = MOCK_REFLECTION.reflection!;

  it.each([
    ["no quote at all", "Only the character's own words.", []],
    ["one quote in the middle", 'He wrote that Tiago "daba una cena", and all of Manila came.', [{ text: "daba una cena", passage_id: "p1" }]],
    ["a quote at the very start and one at the very end", "daba una cena, he wrote, and then: en Binondo", [{ text: "daba una cena", passage_id: "p1" }, { text: "en Binondo", passage_id: "p2" }]],
    ["the same quote twice", "daba una cena, and again daba una cena.", [{ text: "daba una cena", passage_id: "p1" }]],
    ["two quotes with nothing between them", "daba una cenaen Binondo", [{ text: "daba una cena", passage_id: "p1" }, { text: "en Binondo", passage_id: "p2" }]],
    ["a quote that is not in the text", "Only the character's own words.", [{ text: "daba una cena", passage_id: "p1" }]],
    ["a quote with characters a pattern would read as signs", "He asked: ¿Qué (dijo)? [sic] a+b*c. And so on.", [{ text: "¿Qué (dijo)? [sic] a+b*c.", passage_id: "p1" }]],
    ["a quote that begins another, listed first", "su casa, como su país, he wrote.", [{ text: "su casa", passage_id: "p1" }, { text: "su casa, como su país", passage_id: "p2" }]],
    ["a quote that begins another, listed second", "su casa, como su país, he wrote.", [{ text: "su casa, como su país", passage_id: "p2" }, { text: "su casa", passage_id: "p1" }]],
    ["the same words from two passages", "daba una cena, he wrote.", [{ text: "daba una cena", passage_id: "p1" }, { text: "daba una cena", passage_id: "p2" }]],
    ["the mock reflection in Tagalog", reflection.tl, reflection.quoted_spans],
    ["the mock reflection in English", reflection.en, reflection.quoted_spans],
  ] as [string, string, QuoteSpan[]][])("draws what the card drew before: %s", (_what, text, spans) => {
    const now = html(<Quoted text={text} spans={spans} />);
    expect(now).toBe(html(asBefore(text, spans)));
    // The measure itself is not empty air: the text is all there.
    expect(now.replace(/<[^>]+>/g, "")).toBe(text.replace(/&/g, "&amp;"));
  });

  it("is a mark with role mark, the passage id and the card's classes, with plain spans around it", () => {
    render(
      <p data-testid="text">
        <Quoted text="He wrote: daba una cena. So it began." spans={[{ text: "daba una cena", passage_id: "p1" }]} />
      </p>,
    );
    const text = screen.getByTestId("text");
    expect([...text.children].map((el) => el.tagName)).toEqual(["SPAN", "MARK", "SPAN"]);
    const mark = within(text).getByRole("mark");
    expect(mark).toHaveTextContent("daba una cena");
    expect(mark).toHaveAttribute("data-passage-id", "p1");
    expect(mark).toHaveClass(...MARK_CLASSES.split(" "));
    expect(mark.className).toBe(MARK_CLASSES);
    expect(mark).not.toHaveAttribute("lang");
    expect(text.querySelector("cite")).toBeNull();
    expect(text.querySelector(".sr-only")).toBeNull();
  });

  it("draws the card's reflection exactly as before the part was shared", () => {
    render(<ReflectionCard data={MOCK_REFLECTION} />);
    const card = screen.getByRole("region", { name: "In Rizal's voice" });
    const paragraph = within(card).getByRole("mark").parentElement!;
    expect(paragraph.tagName).toBe("P");
    expect(paragraph).toHaveAttribute("lang", "tl");
    expect(paragraph.innerHTML).toBe(
      '<span>Isang hapunan lang iyon sa Binondo, pero doon ko unang nakita kung paano nagtitipon ang aking bayan. Sinulat ko noon na si Kapitan Tiago ay "</span>' +
        `<mark role="mark" data-passage-id="${ES_PASSAGE_ID}" class="${MARK_CLASSES}">daba una cena</mark>` +
        '<span>", at sa likod ng mga salitang iyon ay ang buong Maynila.</span>',
    );
  });
});

describe("for the chat, with its extras", () => {
  const spoken = { start: "Rizal's own words begin.", end: "Rizal's own words end." };
  const quote: QuoteSpan = { text: "su casa, como su país", passage_id: "p1", language: "es", source: "Noli Me Tángere, chapter 1" };
  const text = "The first chapter says: su casa, como su país. In plain words: his house.";

  const chat = (spans: QuoteSpan[] = [quote], words = text) =>
    render(
      <p data-testid="text">
        <Quoted text={words} spans={spans} spoken={spoken} />
      </p>,
    );

  it("reads in this order: words before, opening words, quote, closing words, source, words after", () => {
    chat();
    const read = screen.getByTestId("text").textContent ?? "";
    const pieces = ["The first chapter says: ", spoken.start, quote.text, spoken.end, quote.source!, ". In plain words: his house."];
    const at = pieces.map((piece) => read.indexOf(piece));
    expect(at.every((i) => i >= 0)).toBe(true);
    expect(at).toEqual([...at].sort((a, b) => a - b));
    // And nothing else is in it, with a space wherever two pieces would run together when spoken.
    expect(read).toBe(
      "The first chapter says: Rizal's own words begin. su casa, como su país Rizal's own words end. Noli Me Tángere, chapter 1. In plain words: his house.",
    );
  });

  it("marks the quote as the card does, and with the language it was written in", () => {
    chat();
    const mark = screen.getByRole("mark");
    expect(mark.tagName).toBe("MARK");
    expect(mark).toHaveAttribute("data-passage-id", "p1");
    expect(mark).toHaveAttribute("lang", "es");
    expect(mark.className).toBe(MARK_CLASSES);
    // Only his words are in the mark: the spoken words and the source must not be read as Spanish.
    expect(mark.textContent).toBe(quote.text);
  });

  it("puts the spoken words right before and right after the mark, hidden from the eye only", () => {
    chat();
    const mark = screen.getByRole("mark");
    const before = mark.previousElementSibling!;
    const after = mark.nextElementSibling!;
    expect(before.tagName).toBe("SPAN");
    expect(before).toHaveClass("sr-only");
    expect(before.textContent).toBe("Rizal's own words begin. ");
    expect(after.tagName).toBe("SPAN");
    expect(after).toHaveClass("sr-only");
    expect(after.textContent).toBe(" Rizal's own words end.");
    // Hidden from the eye, not from a screen reader.
    for (const el of [before, after]) {
      expect(el).not.toHaveAttribute("aria-hidden");
      expect(el).not.toHaveAttribute("hidden");
      expect(el).not.toHaveAttribute("lang");
    }
  });

  it("names the source in a cite right after the quote, in upright type, with nothing but the source in it", () => {
    chat();
    const mark = screen.getByRole("mark");
    const cite = screen.getByTestId("text").querySelector("cite")!;
    expect(cite).not.toBeNull();
    expect(cite.textContent).toBe("Noli Me Tángere, chapter 1");
    expect(cite).toHaveClass("not-italic");
    expect(cite).not.toHaveClass("sr-only");
    expect(cite).not.toHaveAttribute("lang");
    expect(mark.contains(cite)).toBe(false);
    // Right after: only the closing spoken words stand between the mark and its source.
    expect(mark.nextElementSibling!.nextElementSibling).toBeNull();
    expect(mark.parentElement!.nextElementSibling).toBe(cite);
    expect(cite.previousSibling!.textContent).toBe(" ");
  });

  it("keeps the spoken words with their line: they and the mark are in a positioned span of the quote's own", () => {
    chat();
    const mark = screen.getByRole("mark");
    const group = mark.parentElement!;
    // Words hidden this way are taken out of the line. With no positioned box around them they stay
    // behind when a conversation scrolls, and stretch whatever is around it (measured in two browsers).
    expect(group.tagName).toBe("SPAN");
    expect(group).toHaveClass("relative");
    expect(group).not.toBe(screen.getByTestId("text"));
    expect([...group.children].map((el) => `${el.tagName}.${el.className.split(" ")[0]}`)).toEqual(["SPAN.sr-only", "MARK.rounded", "SPAN.sr-only"]);
    expect(group).not.toHaveAttribute("lang");
    expect(group).not.toHaveAttribute("role");
  });

  it("gives every place the quote stands the same words, language and source", () => {
    chat([quote], "First: su casa, como su país. Again: su casa, como su país.");
    const text = screen.getByTestId("text");
    const marks = within(text).getAllByRole("mark");
    expect(marks).toHaveLength(2);
    for (const mark of marks) expect(mark).toHaveAttribute("lang", "es");
    expect(text.querySelectorAll("cite")).toHaveLength(2);
    expect(text.querySelectorAll(".sr-only")).toHaveLength(4);
    expect(text.textContent).toBe(
      "First: Rizal's own words begin. su casa, como su país Rizal's own words end. Noli Me Tángere, chapter 1. Again: Rizal's own words begin. su casa, como su país Rizal's own words end. Noli Me Tángere, chapter 1.",
    );
  });

  it("gives each quote its own passage's language and source", () => {
    const english: QuoteSpan = { text: "gave a dinner", passage_id: "p2", language: "en", source: "The Social Cancer, chapter 1" };
    chat([quote, english], "He wrote su casa, como su país and, in English, gave a dinner.");
    const [first, second] = within(screen.getByTestId("text")).getAllByRole("mark");
    expect(first).toHaveAttribute("lang", "es");
    expect(first).toHaveAttribute("data-passage-id", "p1");
    expect(second).toHaveAttribute("lang", "en");
    expect(second).toHaveAttribute("data-passage-id", "p2");
    const cites = [...screen.getByTestId("text").querySelectorAll("cite")].map((c) => c.textContent);
    expect(cites).toEqual(["Noli Me Tángere, chapter 1", "The Social Cancer, chapter 1"]);
  });

  it("leaves text with no quote as plain text: no mark, no spoken words, no source", () => {
    chat([], "Only the character's own words.");
    const text = screen.getByTestId("text");
    expect(text.textContent).toBe("Only the character's own words.");
    expect(text.children).toHaveLength(0);
  });

  it("marks nothing for a quote of no words", () => {
    chat([{ text: "", passage_id: "p1", language: "es", source: "Nowhere" }], "Only the character's own words.");
    const text = screen.getByTestId("text");
    expect(text.textContent).toBe("Only the character's own words.");
    expect(text.querySelector("mark, cite, .sr-only")).toBeNull();
  });

  it("still marks the other quotes when one has no words", () => {
    chat([{ text: "", passage_id: "p0" }, quote]);
    expect(within(screen.getByTestId("text")).getAllByRole("mark")).toHaveLength(1);
    expect(screen.getByRole("mark").textContent).toBe(quote.text);
  });
});

describe("each extra by itself", () => {
  it("adds only the spoken words when a quote brings no language and no source", () => {
    render(
      <p data-testid="text">
        <Quoted text="He wrote: daba una cena." spans={[{ text: "daba una cena", passage_id: "p1" }]} spoken={{ start: "Begin.", end: "End." }} />
      </p>,
    );
    const text = screen.getByTestId("text");
    expect(text.textContent).toBe("He wrote: Begin. daba una cena End..");
    expect(screen.getByRole("mark")).not.toHaveAttribute("lang");
    expect(text.querySelector("cite")).toBeNull();
  });

  it("adds only the language and the source when no spoken words are given", () => {
    render(
      <p data-testid="text">
        <Quoted text="He wrote: daba una cena." spans={[{ text: "daba una cena", passage_id: "p1", language: "es", source: "Noli, chapter 1" }]} />
      </p>,
    );
    const text = screen.getByTestId("text");
    expect(text.textContent).toBe("He wrote: daba una cena Noli, chapter 1.");
    expect(screen.getByRole("mark")).toHaveAttribute("lang", "es");
    expect(text.querySelector(".sr-only")).toBeNull();
    expect(screen.getByRole("mark").nextElementSibling!.tagName).toBe("CITE");
    // No hidden words, so no span around the mark: it stands in the text as in the card.
    expect(screen.getByRole("mark").parentElement).toBe(text);
  });
});
