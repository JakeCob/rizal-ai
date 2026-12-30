/**
 * Behaviors (plan 023, behavior 24; non-negotiable 1): the check that code
 * makes before any words in an answer are shown as Rizal's own.
 * - a quote passes only when its words are in the answer and are, letter for
 *   letter, in the passage it names among the answer's own passages
 * - each way of failing fails by itself: a passage that is not there, the
 *   wrong passage, one letter changed, another letter case, an accent
 *   dropped or added, an accent typed as two characters, a space too many,
 *   no words at all, words that are not in the answer
 * - a quote that fails is only left out: the good ones stay, in their order,
 *   and the answer's sentences are untouched, so the failed words read as
 *   the character's plain text
 * - a quote that passes carries what the chat shows beside it: the language
 *   and the source of its passage
 * - an answer or a quote that was not checked cannot stand in for a checked
 *   one: the type check refuses it (the typecheck run proves this part)
 * - what arrives with no sentences, or with no list of quotes or of passages,
 *   is no answer: the check refuses it whole, also when it has no quote that
 *   would have tripped the check, so the store can call the turn failed
 * - the stand-in's own answer passes, in both languages
 */
import { describe, expect, it } from "vitest";
import { en } from "@/lib/i18n/en";
import { tl } from "@/lib/i18n/tl";
import { checkAnswer, checkQuotes, type CheckedAnswer, type CheckedQuote } from "./quotes";
import { SAMPLE_PASSAGE_ID, SAMPLE_QUOTE, createStandIn } from "./standin";
import type { TalkAnswer, TalkPassage, TalkQuote } from "./types";

const FIRST: TalkPassage = {
  id: "passage-1",
  text: "Capitán Tiago pasaba entonces por el hombre más rumboso, y sabíase que su casa, como su país, no cerraba las puertas á nadie.",
  source: "Noli Me Tángere, chapter 1",
  language: "es",
};
const SECOND: TalkPassage = {
  id: "passage-2",
  text: "Como una sacudida eléctrica corrió la noticia en el mundo de los parásitos.",
  source: "Noli Me Tángere, chapter 1, the second paragraph",
  language: "es",
};
const ENGLISH: TalkPassage = {
  id: "passage-3",
  text: "Like an electric shock the announcement ran through the world of parasites.",
  source: "The Social Cancer, chapter 1",
  language: "en",
};

const GOOD = "su casa, como su país, no cerraba las puertas á nadie";

/** An answer that holds every quote's words, so only the passage can fail a quote unless a test says otherwise. */
function answerWith(quotes: TalkQuote[], text?: string): TalkAnswer {
  return {
    text: text ?? `He wrote of the house: ${quotes.map((q) => q.text).join(" He also wrote: ")} That is all.`,
    quotes,
    passages: [FIRST, SECOND, ENGLISH],
  };
}

const quote = (text: string, passage_id = FIRST.id): TalkQuote => ({ text, passage_id });

describe("a quote that passes", () => {
  it("is in the answer and, letter for letter, in the passage it names", () => {
    expect(checkQuotes(answerWith([quote(GOOD)]))).toEqual([
      { text: GOOD, passage_id: FIRST.id, language: "es", source: FIRST.source },
    ]);
  });

  it("carries the language and the source of its own passage", () => {
    const words = "the world of parasites";
    expect(checkQuotes(answerWith([quote(words, ENGLISH.id)]))).toEqual([
      { text: words, passage_id: ENGLISH.id, language: "en", source: ENGLISH.source },
    ]);
  });

  it("may be the whole passage", () => {
    expect(checkQuotes(answerWith([quote(SECOND.text, SECOND.id)]))).toHaveLength(1);
  });
});

describe("a quote that fails, each way by itself", () => {
  it.each([
    ["names a passage that is not among the answer's passages", quote(GOOD, "passage-9")],
    ["names the wrong passage: the words are in another one", quote(GOOD, SECOND.id)],
    ["has one letter changed", quote("su cosa, como su país, no cerraba las puertas á nadie")],
    ["has one letter in another case", quote("Su casa, como su país, no cerraba las puertas á nadie")],
    ["has an accent dropped", quote("su casa, como su pais, no cerraba las puertas á nadie")],
    ["has an accent added", quote("su casa, cómo su país, no cerraba las puertas á nadie")],
    ["has an accent typed as two characters, which looks the same", quote("su casa, como su pai\u0301s, no cerraba las puertas á nadie")],
    ["has a space too many", quote("su casa,  como su país, no cerraba las puertas á nadie")],
    ["has a line break for a space", quote("su casa, como su país,\nno cerraba las puertas á nadie")],
    ["has one mark of punctuation changed", quote("su casa; como su país, no cerraba las puertas á nadie")],
    ["runs past the end of the passage", quote("no cerraba las puertas á nadie. Y más")],
    ["has no words", quote("")],
    ["has only a space, which every passage holds", quote(" ")],
  ])("%s", (_how, bad) => {
    const answer = answerWith([bad]);
    // The words are in the answer, so it is the passage that fails it (or the lack of words).
    expect(answer.text).toContain(bad.text);
    expect(checkQuotes(answer)).toEqual([]);
  });

  it("has words that are in the passage but not in the answer", () => {
    const answer = answerWith([quote(GOOD)], "He wrote of the house, in other words than his.");
    expect(FIRST.text).toContain(GOOD);
    expect(checkQuotes(answer)).toEqual([]);
  });

  it("is in the answer in another letter case than in the passage and the quote", () => {
    const answer = answerWith([quote(GOOD)], `He wrote: ${GOOD.toUpperCase()}.`);
    expect(checkQuotes(answer)).toEqual([]);
  });
});

describe("an answer with good and bad quotes", () => {
  const bad = quote("su casa, como su pais");
  const alsoGood = quote("corrió la noticia", SECOND.id);
  const mixed = answerWith([quote(GOOD), bad, alsoGood]);

  it("keeps the good ones in their order and leaves the bad one out", () => {
    expect(checkQuotes(mixed).map((q) => q.text)).toEqual([GOOD, alsoGood.text]);
  });

  it("changes nothing in the answer it was given", () => {
    const before = JSON.stringify(mixed);
    checkQuotes(mixed);
    checkAnswer(mixed);
    expect(JSON.stringify(mixed)).toBe(before);
  });

  it("gives the answer back with its sentences and passages as they were, and only the checked quotes", () => {
    const checked = checkAnswer(mixed);
    expect(checked.text).toBe(mixed.text);
    // The failed quote's words are still in the sentences: they read as the character's own.
    expect(checked.text).toContain(bad.text);
    expect(checked.passages).toEqual(mixed.passages);
    expect(checked.quotes).toEqual(checkQuotes(mixed));
    expect(checked.quotes).toHaveLength(2);
  });

  it("takes the same words once: the first passage that holds them", () => {
    const twice: TalkPassage = { ...SECOND, id: "passage-4", text: `${GOOD}, se decía.`, source: "A second place with the same words" };
    const answer: TalkAnswer = {
      text: `He wrote: ${GOOD}.`,
      quotes: [quote(GOOD, "passage-9"), quote(GOOD), quote(GOOD, twice.id)],
      passages: [FIRST, twice],
    };
    expect(checkQuotes(answer)).toEqual([{ text: GOOD, passage_id: FIRST.id, language: "es", source: FIRST.source }]);
  });

  it("has nothing to show as his when there are no quotes or no passages", () => {
    expect(checkQuotes(answerWith([]))).toEqual([]);
    expect(checkQuotes({ text: `He wrote: ${GOOD}.`, quotes: [quote(GOOD)], passages: [] })).toEqual([]);
  });
});

describe("what was not checked", () => {
  it("does not fit where a checked quote or a checked answer is asked for", () => {
    const unchecked: TalkQuote = quote(GOOD);
    const answer = answerWith([unchecked]);
    // Each line below must stay a type error. If one stops being one, `tsc --noEmit` fails on the unused directive.
    // @ts-expect-error an unchecked quote has no language and no source
    const asQuote: CheckedQuote = unchecked;
    // @ts-expect-error an answer as it arrived holds unchecked quotes
    const asAnswer: CheckedAnswer = answer;
    // At run time they are the same objects: only the types keep them apart, which is why the store never skips the check.
    expect(asQuote).toBe(unchecked);
    expect(asAnswer).toBe(answer);
    const checked: CheckedAnswer = checkAnswer(answer);
    expect(checked.quotes[0]).toEqual({ ...unchecked, language: "es", source: FIRST.source });
  });
});

describe("what is not an answer", () => {
  it.each([
    ["nothing", undefined],
    ["words alone, with no parts", "Words."],
    ["sentences that are not text", { text: 5, quotes: [], passages: [] }],
    ["no sentences", { quotes: [], passages: [] }],
    ["quotes that are not a list", { text: "Words.", quotes: null, passages: [] }],
    ["no list of quotes", { text: "Words.", passages: [] }],
    ["quotes that are text, which a loop would take for a list of nothing", { text: "Words.", quotes: "", passages: [] }],
    ["passages that are not a list", { text: "Words.", quotes: [], passages: "none" }],
    ["no list of passages", { text: "Words.", quotes: [] }],
    // A passage is drawn under "Where this comes from": one that is not a passage would break the screen there.
    ["a passage that is nothing", { text: "Words.", quotes: [], passages: [null] }],
    ["a passage whose words are not text", { text: "Words.", quotes: [], passages: [{ id: "p1", text: { a: 1 }, source: "Noli", language: "es" }] }],
    ["a passage whose source is not text", { text: "Words.", quotes: [], passages: [{ id: "p1", text: "Words.", source: { a: 1 }, language: "es" }] }],
    ["a passage with no id", { text: "Words.", quotes: [], passages: [{ text: "Words.", source: "Noli", language: "es" }] }],
  ])("is refused whole: %s", (_what, broken) => {
    expect(() => checkAnswer(broken as never)).toThrow(TypeError);
  });

  it("is not the same as an answer with no quotes and no passages: that one is whole", () => {
    expect(checkAnswer({ text: "Words.", quotes: [], passages: [] })).toEqual({ text: "Words.", quotes: [], passages: [] });
  });
});

describe("the stand-in's answer", () => {
  it.each([
    ["en", en.talkSampleSource],
    ["tl", tl.talkSampleSource],
  ] as const)("passes the check in %s", async (lang, source) => {
    const reply = await createStandIn({ delayMs: 0 }).ask({ question: "Who was Capitan Tiago?", lang, allow_spoilers: false, history: [] });
    if (reply.status !== "answered") throw new Error(`expected an answer, got ${reply.status}`);
    expect(checkQuotes(reply.answer)).toEqual([{ text: SAMPLE_QUOTE, passage_id: SAMPLE_PASSAGE_ID, language: "es", source }]);
  });
});
