/**
 * What the chat with Piso, the AI character that speaks as Rizal (D54), asks and is told (plan 023,
 * D50). The API's contract for the chat exists since plan 033
 * (apps/api/src/rizalai/contracts/talk.py, generated into
 * lib/types.generated.ts), and lib/talk/live.ts is where the two meet: it
 * sends the generated request and turns the generated reply into these.
 *
 * These stay the conversation's own types because two things answer it, the
 * API and the stand-in, and because the generated names for a reply's parts
 * are a machine's. Field names are the API's snake_case, and a quote has
 * the two fields the voice card's QuotedSpan already has.
 */

/** The language a passage was written in, or translated into. */
export type PassageLanguage = "es" | "tl" | "en";

/** One stored passage that an answer was written from. */
export interface TalkPassage {
  id: string;
  /** The passage word for word, as the corpus stores it: one paragraph, its lines joined by single spaces. */
  text: string;
  /** Where it comes from, in words for the reader, already in the reader's language. */
  source: string;
  /** Which language the text is in, so the page can say so (lang) and a screen reader reads Spanish as Spanish. */
  language: PassageLanguage;
}

/**
 * Words in an answer that are said to be Rizal's own, and the passage they
 * are said to come from. This is only a claim: nothing shows as his until
 * lib/talk/quotes.ts has found the words in that passage, letter for letter.
 */
export interface TalkQuote {
  text: string;
  passage_id: string;
}

export interface TalkAnswer {
  /** The character's sentences, with the words of each quote inside them. */
  text: string;
  quotes: TalkQuote[];
  /** The passages the answer was written from, listed under "Where this comes from". */
  passages: TalkPassage[];
}

/** An earlier question and the answer it got. */
export interface TalkExchange {
  question: string;
  answer: string;
}

export interface TalkRequest {
  question: string;
  /** The interface language the reader chose: the character answers in it. */
  lang: "en" | "tl";
  /** False at first. True only once the reader has chosen to see an answer that tells of a chapter not yet read. */
  allow_spoilers: boolean;
  /**
   * The conversation so far. No message is stored on the server (plan 018,
   * behaviors 10 and 11), so the browser sends it again with every question.
   */
  history: TalkExchange[];
}

/**
 * What comes back for a question. A warning holds no answer on purpose: the
 * answer exists only after the reader agrees, which is the same question
 * asked again with allow_spoilers true. "resting" is not an error either: a
 * limit was reached (SPEC.md 4.2), and the chat says so.
 */
export type TalkReply =
  | { status: "answered"; answer: TalkAnswer }
  | { status: "spoiler_warning" }
  | { status: "resting"; opens?: RestingUntil };

/** When a resting chat opens again: after a day's limit, or after the month's budget (plan 033). */
export type RestingUntil = "tomorrow" | "next_month";

/**
 * Whatever answers. The conversation knows only this, never who is behind
 * it, so the stand-in of today and the API of plan 018 are swapped in one
 * place and tests pass a fake (AGENTS.md: outside clients sit behind a
 * protocol with a fake).
 */
export interface TalkClient {
  /** The promise is rejected when no answer arrives. */
  ask(request: TalkRequest): Promise<TalkReply>;
  /** True when the answers are samples and not the character's, so the chat can say so on screen. */
  readonly sample?: boolean;
}
