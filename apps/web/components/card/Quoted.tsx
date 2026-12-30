import { Fragment } from "react";

/**
 * Generated text with Rizal's own words set apart inside it (non-negotiable
 * 1, D03). One part draws this for the two places that have such text: the
 * "In Rizal's voice" card and the chat (plan 023, D50). It does not check
 * anything. Whoever calls it passes only quotes that code has already found
 * word for word in a stored passage: the API does that for the card before a
 * reflection is published, and lib/talk/quotes.ts does it for the chat.
 *
 * The card asks for the plain form: a highlighted mark that carries its
 * passage id, with plain spans between. That output must not change by one
 * element, because the layout gate (e2e/layout.spec.ts) keeps a record of
 * every element of the card.
 *
 * The chat asks for more, and each piece is there only when asked for:
 * - `spoken`: a few words before and after the quote that only a screen
 *   reader speaks. To the eye the highlight says where his words begin and
 *   end. A reader who cannot see hears an answer as one run of speech, so
 *   without these words the character's sentence and Rizal's would be one.
 * - a quote's `language`: set as lang on the mark, so a screen reader reads
 *   Spanish in a Spanish voice. The spoken words and the source stay outside
 *   the mark for the same reason: they are in the reader's language.
 * - a quote's `source`: shown right after the quote in a cite, in small
 *   upright type. Its muted ink holds 4.5:1 on the page, the card, the
 *   muted and the popover colors (lib/theme/contrast.test.ts).
 *
 * Frontend notes for a reader who knows Python better:
 * - "sr-only" is the usual way to keep words in the page for a screen
 *   reader and off the screen: the element is clipped to one pixel and
 *   taken out of the line. Taken out, it no longer moves with a box that
 *   scrolls unless something around it is "positioned". Measured in
 *   Chromium and WebKit, with a long conversation scrolled to its end: the
 *   hidden words stayed where their lines had been, and stretched the sheet
 *   around the conversation from 300px to 2,832px. So the spoken words and
 *   the mark sit in a span of their own with position: relative, which
 *   changes nothing to the eye and keeps them with their line wherever the
 *   chat puts this text.
 * - A Fragment groups the pieces of one quote without adding an element, so
 *   the card's output stays a bare mark.
 */

/** Words shown as Rizal's own. A QuotedSpan of the voice card fits, and so does a checked quote of the chat. */
export interface QuoteSpan {
  /** The words, exactly as they stand in the text. */
  text: string;
  /** The stored passage the words were found in. */
  passage_id: string;
  /** The chat only: the language of that passage, for lang on the mark. */
  language?: string;
  /** The chat only: where the passage comes from, in words for the reader. */
  source?: string;
}

/** Words only a screen reader speaks, before and after each quote. */
export interface SpokenAroundQuote {
  start: string;
  end: string;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Every place a quote's words stand in the text becomes a mark. The rest is plain spans. */
export function Quoted({ text, spans, spoken }: { text: string; spans: readonly QuoteSpan[]; spoken?: SpokenAroundQuote }): React.ReactNode {
  // A quote of no words would match between every two letters.
  const quotes = spans.filter((s) => s.text !== "");
  if (quotes.length === 0) return text;
  const pattern = new RegExp(`(${quotes.map((s) => escapeRegExp(s.text)).join("|")})`, "g");
  const byText = new Map(quotes.map((s) => [s.text, s]));
  // Splitting on a pattern in brackets keeps the matches: plain text and quotes take turns.
  return text.split(pattern).map((part, i) => {
    const quote = byText.get(part);
    if (!quote?.passage_id) return <span key={i}>{part}</span>;
    const mark = (
      <mark
        role="mark"
        data-passage-id={quote.passage_id}
        lang={quote.language}
        className="rounded bg-highlight px-0.5 font-serif italic text-highlight-foreground"
      >
        {part}
      </mark>
    );
    return (
      <Fragment key={i}>
        {spoken ? (
          <span className="relative">
            <span className="sr-only">{`${spoken.start} `}</span>
            {mark}
            <span className="sr-only">{` ${spoken.end}`}</span>
          </span>
        ) : (
          mark
        )}
        {quote.source && (
          <>
            {" "}
            <cite className="text-[0.85em] not-italic text-muted-foreground">{quote.source}</cite>
          </>
        )}
      </Fragment>
    );
  });
}
