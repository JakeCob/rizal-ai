import { isMockMode, type TokenSource } from "@/lib/api/client";
import type { TalkIn, TalkOut } from "@/lib/types.generated";
import type { TalkClient, TalkReply, TalkRequest } from "./types";

/**
 * The client that asks the API for Piso's answers (plan 033, D59). It takes
 * the stand-in's place when the build says the chat is live; the
 * conversation (thread.ts) cannot tell the two apart.
 *
 * Notes for a reader who knows Python better:
 * - TalkIn and TalkOut are generated from the API's own Pydantic models
 *   (packages/contracts/schema.json), so if the API's contract changes and
 *   this file no longer fits it, the type check fails here, in one place.
 * - A promise that is "rejected" is JavaScript's raised exception for
 *   something awaited. The conversation shows "The answer did not arrive"
 *   with Try again for any rejection, so every way of having no answer is
 *   made a rejection here: no session, a status that is not 200, a reply
 *   that says "answered" and holds no answer.
 * - The server stores no message, so the browser sends the conversation so
 *   far with each question. The API refuses more than six exchanges or an
 *   answer over 4,000 characters (its caps on what one message can cost);
 *   the oldest are left out here so a long conversation is not refused.
 */

/** The API's caps (apps/api/src/rizalai/contracts/talk.py). A request over them is refused whole. */
export const MAX_HISTORY_TURNS = 6;
export const MAX_HISTORY_ANSWER_CHARS = 4000;

/** True when this build's chat asks the API. Mock mode has no API to ask, so there it is always the stand-in. */
export function talkIsLive(): boolean {
  return process.env.NEXT_PUBLIC_TALK_LIVE === "on" && !isMockMode();
}

export function createLiveClient({
  baseUrl,
  getToken,
  fetcher = fetch,
}: {
  baseUrl: string;
  getToken: TokenSource;
  /** The browser's fetch. A test passes its own. */
  fetcher?: typeof fetch;
}): TalkClient {
  return {
    async ask(request: TalkRequest): Promise<TalkReply> {
      const token = await getToken();
      if (!token) throw new Error("No session: the question was not sent.");
      const body = {
        question: request.question,
        lang: request.lang,
        allow_spoilers: request.allow_spoilers,
        history: request.history.slice(-MAX_HISTORY_TURNS).map((turn) => ({
          question: turn.question,
          // Cut by code points, as the API counts, so a cut never splits a character.
          answer: Array.from(turn.answer).slice(0, MAX_HISTORY_ANSWER_CHARS).join(""),
        })),
      } as TalkIn;
      const res = await fetcher(`${baseUrl}/talk`, {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(`/talk failed with ${res.status}`);
      const out = (await res.json()) as TalkOut;
      switch (out.status) {
        case "answered":
          if (!out.answer) throw new Error("/talk said answered and sent no answer");
          return { status: "answered", answer: out.answer };
        case "spoiler_warning":
          return { status: "spoiler_warning" };
        case "resting":
          return { status: "resting", opens: out.opens ?? "tomorrow" };
        default:
          throw new Error("/talk sent a reply this app does not know");
      }
    },
  };
}
