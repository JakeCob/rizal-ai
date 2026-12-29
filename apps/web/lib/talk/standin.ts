import { en, type Messages } from "@/lib/i18n/en";
import { tl } from "@/lib/i18n/tl";
import type { TalkAnswer, TalkClient, TalkReply, TalkRequest } from "./types";

/**
 * The stand-in for the chatbot (plan 023, D50). It answers the chat until
 * plan 018 builds the real one, and it calls nothing: no model, no API, no
 * request of any kind. It exists so the button, the window and every state
 * of the conversation can be built and tried on a phone before a chatbot
 * exists. It goes when the real client arrives (tech debt 72).
 *
 * It has one answer, a sample, with one quote. So that a tester can still
 * see every state, three words in a question steer it:
 * - "spoiler": the warning comes first, and the answer only once the reader
 *   has agreed (the same question asked again with allow_spoilers true).
 * - "error": no answer arrives the first time, and one does when the same
 *   question is asked again, which is what "Try again" does.
 * - the eleventh question of a visit gets "resting". A visit ends with a
 *   reload, like the conversation.
 *
 * Notes for a reader who knows Python better:
 * - This file reads the two message files directly, the one place outside
 *   lib/i18n that does. Components get their words from the useT() hook,
 *   but a hook works only inside a component, and this is plain code called
 *   by the conversation's store. It also must answer in the language of the
 *   request, as the API will, and not in whatever the page shows by then.
 * - createStandIn() returns an object that remembers its own visit (how
 *   many questions were used, which ones have failed once) in variables
 *   only it can reach, the way a Python closure or a small class would.
 *   Nothing of it is stored anywhere.
 */

/** An id only the stand-in uses. In the real answers it is the id of a source_passages row. */
export const SAMPLE_PASSAGE_ID = "cc000000-0000-4000-8000-000000000001";

/**
 * The first paragraph of chapter 1 of Noli me tángere in Rizal's Spanish
 * (1887), exactly as the API's ingest stores it: one line, single spaces.
 * It is content, so it is checked like content: standin.test.ts reads the
 * corpus file and fails if this is not that paragraph word for word.
 */
export const SAMPLE_PASSAGE_TEXT =
  "A fines de Octubre, don Santiago de los Santos, conocido popularmente con el nombre de «Capitán Tiago», daba una cena, que, sin embargo de haberla anunciado aquella tarde tan sólo, contra su costumbre, era ya el tema de todas las conversaciones en Binondo, en otros arrabales y hasta en Intramuros. Capitán Tiago pasaba entonces por el hombre más rumboso, y sabíase que su casa, como su país, no cerraba las puertas á nadie, como no fuese al comercio ó á toda idea nueva ó atrevida.";

/** The words of that paragraph the sample answer shows as Rizal's own. Not in the message files: his Spanish is never translated. */
export const SAMPLE_QUOTE = "su casa, como su país, no cerraba las puertas á nadie, como no fuese al comercio ó á toda idea nueva ó atrevida";

/** Long enough for "Writing an answer" to be seen, short enough not to be waited for. */
export const STAND_IN_DELAY_MS = 600;

/** SPEC.md 4.2's starting number for a learner's day. Here a visit stands in for the day. */
export const QUESTIONS_PER_VISIT = 10;

const MESSAGES: Record<TalkRequest["lang"], Messages> = { en, tl };

function sampleAnswer(lang: TalkRequest["lang"]): TalkAnswer {
  const t = MESSAGES[lang];
  return {
    // The character's own sentences around his words. The full stop after the quote closes the source line that the chat puts there.
    text: `${t.talkSampleLead} ${SAMPLE_QUOTE}. ${t.talkSampleTail}`,
    quotes: [{ text: SAMPLE_QUOTE, passage_id: SAMPLE_PASSAGE_ID }],
    passages: [{ id: SAMPLE_PASSAGE_ID, text: SAMPLE_PASSAGE_TEXT, source: t.talkSampleSource, language: "es" }],
  };
}

export function createStandIn({ delayMs = STAND_IN_DELAY_MS }: { delayMs?: number } = {}): TalkClient {
  /** How many of the visit's questions are used up. */
  let used = 0;
  /** Questions with "error" that have failed and not yet been asked again. */
  const failed = new Set<string>();

  /** What a question gets, decided the moment it arrives, as a server would. Null is a failure. */
  function decide(request: TalkRequest): TalkReply | null {
    const words = request.question.toLowerCase();
    // Agreeing to a spoiler is the question the warning already counted, so it uses none up and is never refused.
    const counted = !request.allow_spoilers;
    if (counted && used >= QUESTIONS_PER_VISIT) return { status: "resting" };
    if (words.includes("error")) {
      // delete() says whether it was there: there means this is the second asking.
      const askedAgain = failed.delete(request.question);
      if (!askedAgain) {
        failed.add(request.question);
        return null;
      }
    }
    if (counted) used += 1;
    if (words.includes("spoiler") && !request.allow_spoilers) return { status: "spoiler_warning" };
    return { status: "answered", answer: sampleAnswer(request.lang) };
  }

  return {
    sample: true,
    async ask(request) {
      const reply = decide(request);
      // No timer at all for a wait of nothing, so a test with a stopped clock still gets its answer.
      if (delayMs > 0) await new Promise<void>((done) => setTimeout(done, delayMs));
      if (reply === null) throw new Error("The stand-in fails this question once: its text has the word that asks for it.");
      return reply;
    },
  };
}
