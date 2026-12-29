import type { PassageLanguage, TalkAnswer, TalkPassage, TalkQuote } from "./types";

/**
 * The check that code makes before any words in an answer are shown as
 * Rizal's own (non-negotiable 1; plan 023, behavior 24; D50). An answer says
 * which of its words are his and which passage they are from. That is a
 * claim, made by a model, and it is not believed. A quote is kept only when
 * its words
 * - are there at all (a quote of nothing, or of spaces, would mark every
 *   gap in the answer),
 * - are in the answer's own text, and
 * - are in the passage it names, among the passages that came with the
 *   answer, letter for letter.
 *
 * "Letter for letter" forgives nothing: not another letter case, not an
 * accent, not a second space, not an accent typed as two characters that
 * looks the same on screen. The API's check for the voice card folds runs
 * of white space first (apps/api, generation/validator.py); this one does
 * not, because the words go on screen exactly as the answer has them, and
 * being stricter can only show less as his, never more.
 *
 * A quote that fails is left out and nothing else happens to it: its words
 * stay in the answer's sentences, where they read as the character's own
 * plain text. No mark, no source, nothing that says Rizal.
 */

/** A quote that passed, with the two facts about its passage that the chat shows with it. */
export interface CheckedQuote extends TalkQuote {
  /** The language the passage is in: the quote is marked with it (lang), so a screen reader reads Spanish as Spanish. */
  language: PassageLanguage;
  /** Where the passage comes from, in words for the reader: shown right after the quote. */
  source: string;
}

/**
 * An answer as the chat may show it: the same sentences and passages, and of
 * the quotes only those that passed. The conversation's store keeps answers
 * in this form alone, so nothing downstream of it ever holds a quote that
 * was not checked. A plain TalkQuote does not fit here by its type (it has
 * no language and no source), which keeps an unchecked one from slipping in.
 */
export interface CheckedAnswer {
  text: string;
  quotes: CheckedQuote[];
  passages: TalkPassage[];
}

/** Only the quotes that pass, in the answer's order. The same words are kept once, from the first passage that holds them. */
export function checkQuotes(answer: TalkAnswer): CheckedQuote[] {
  const kept: CheckedQuote[] = [];
  for (const quote of answer.quotes) {
    if (quote.text.trim() === "") continue;
    if (!answer.text.includes(quote.text)) continue;
    const passage = answer.passages.find((p) => p.id === quote.passage_id);
    if (!passage || !passage.text.includes(quote.text)) continue;
    if (kept.some((k) => k.text === quote.text)) continue;
    kept.push({ text: quote.text, passage_id: passage.id, language: passage.language, source: passage.source });
  }
  return kept;
}

/**
 * The answer in the form the chat may show.
 *
 * What arrived is first looked at as a whole. With no sentences, or with no
 * list of quotes or of passages, it is not an answer, and a TypeError says
 * so: the store then calls the turn failed and shows nothing of it. Without
 * this look such a thing would pass whenever it had no quote for the check
 * to trip on, and the screen would break on it later. The types cannot help
 * here: they describe what was promised, not what came over the wire.
 *
 * Each passage is looked at too, for the three things the screen draws (its
 * id, its words and its source, each as text): a passage without them would
 * be stored as answered and then break the screen under "Where this comes
 * from", taking the whole chat away until a reload. Anything further is
 * trusted, as the app trusts every answer of its own API. Plan 018 writes the
 * real contract and decides how far that trust goes.
 */
export function checkAnswer(answer: TalkAnswer): CheckedAnswer {
  if (typeof answer?.text !== "string" || !Array.isArray(answer.quotes) || !Array.isArray(answer.passages)) {
    throw new TypeError("Not an answer: it needs its sentences, a list of quotes and a list of passages.");
  }
  if (!answer.passages.every(isPassage)) throw new TypeError("Not an answer: one of its passages has no id, no words or no source.");
  return { text: answer.text, quotes: checkQuotes(answer), passages: answer.passages };
}

function isPassage(passage: unknown): boolean {
  if (typeof passage !== "object" || passage === null) return false;
  const { id, text, source } = passage as Record<string, unknown>;
  return typeof id === "string" && typeof text === "string" && typeof source === "string";
}
