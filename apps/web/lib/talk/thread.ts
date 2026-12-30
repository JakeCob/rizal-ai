"use client";

import { useSyncExternalStore } from "react";
import { checkAnswer, type CheckedAnswer } from "./quotes";
import { getAccessToken } from "@/lib/auth/session";
import { createLiveClient, talkIsLive } from "./live";
import { createStandIn } from "./standin";
import type { RestingUntil, TalkClient, TalkExchange, TalkReply, TalkRequest } from "./types";

/**
 * The conversation with Piso, the AI character that speaks as Rizal (plan 023, D50; named Piso by D51; speaks as Rizal by D54): the
 * questions asked in this visit, where each one's answer stands, and what
 * is typed and not yet sent.
 *
 * It is kept in this module's memory and nowhere else. That is what makes
 * it one conversation for the whole site: the chat window and the Talk page
 * read the same one, and it is still there after a move to another page,
 * because a page change swaps components and leaves modules alone. It is
 * also what makes it private: nothing here is written to localStorage,
 * sessionStorage, a cookie or IndexedDB (plan 018, behavior 10), so a
 * reload starts an empty conversation. thread.test.tsx watches all four.
 *
 * Frontend notes for a reader who knows Python better:
 * - The variables below are module level, like a Python module's globals:
 *   one copy per open page. React does not know when they change, so
 *   components read them through useSyncExternalStore, which takes a way to
 *   be told of a change (subscribe) and a way to read the value now. The
 *   audio player keeps what is playing the same way (lib/audio/player.ts),
 *   and the language is read with the same hook (lib/i18n).
 * - The value handed to React must be the same object until something
 *   changes, or React would draw without end. So the state is never changed
 *   in place: every change makes a new object and tells the subscribers.
 * - Next.js also draws pages on the server, which has no conversation. The
 *   third thing useSyncExternalStore takes is the server's answer: empty.
 * - Only one question is on its way at a time. The request in flight is
 *   remembered as an object, and a reply counts only if its request is
 *   still that object. That one comparison is what lets a reply that comes
 *   after the time limit, or after a reset, change nothing.
 */

/** The longest question that is sent (plan 018, behavior 11; plan 023, behavior 29). The chat shows the limit before it is reached. */
export const MAX_QUESTION_CHARS = 500;

/** How long an answer may take. After that the turn is "failed" and the reader can try again (behavior 30). */
export const REPLY_TIMEOUT_MS = 20_000;

/**
 * Where a question's answer stands:
 * - writing: asked, and the answer is on its way
 * - answered: the answer is here, with only its checked quotes
 * - warning: the answer would tell of a chapter not yet read, and the reader has not chosen yet
 * - skipped: the reader chose not to see that answer
 * - failed: no answer arrived, or not in time
 * - resting: a limit of the chat was reached, and no answer was written
 */
export type TurnState = "writing" | "answered" | "warning" | "skipped" | "failed" | "resting";

/** One question of the conversation. The id is its number in this visit: the key for a list, and what retry and the two choices take. */
export type Turn =
  | { id: number; question: string; state: "answered"; answer: CheckedAnswer }
  | { id: number; question: string; state: Exclude<TurnState, "answered">; /** For "resting": when the chat opens again. */ opens?: RestingUntil };

export interface Thread {
  /** Oldest first. */
  turns: readonly Turn[];
  /** What is in the text box and not yet sent, exactly as typed. */
  draft: string;
  /** True from a question's sending until its answer, its failure or the time limit. */
  waiting: boolean;
  /** True while the answers are samples (the stand-in), so the chat can say so. */
  sample: boolean;
}

/** What send() did: "sent", or why not. */
export type SendResult = "sent" | "empty" | "too_long" | "waiting";

const blank = (answering: TalkClient): Thread => ({ turns: [], draft: "", waiting: false, sample: answering.sample === true });

/**
 * Who answers. The API, when this build says the chat is live (plan 033);
 * otherwise the stand-in, which calls nothing and says its answers are
 * samples. Decided when the conversation starts, not per question.
 */
function defaultClient(): TalkClient {
  if (!talkIsLive()) return createStandIn();
  return createLiveClient({ baseUrl: process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000", getToken: getAccessToken });
}

let client: TalkClient = defaultClient();
let timeoutMs = REPLY_TIMEOUT_MS;
/** A visit's first state, which is also all the server ever has. */
const EMPTY = blank(client);
let state: Thread = EMPTY;
let nextId = 1;
/** A request on its way, known by the clock that gives up on it. */
type Pending = { timer: ReturnType<typeof setTimeout> };
/** The one request on its way, if there is one. */
let pending: Pending | null = null;
/** Turns whose reader chose to see an answer that tells of a chapter not yet read. */
const agreed = new Set<number>();
const subscribers = new Set<() => void>();

function change(next: Thread): void {
  state = next;
  for (const tell of [...subscribers]) tell();
}

/** The conversation, for a component: it is drawn again whenever anything in it changes. */
export function useThread(): Thread {
  return useSyncExternalStore(subscribeThread, readThread, () => EMPTY);
}

/**
 * The half-typed text alone, as the pair useState gives, for the text box.
 * A component that reads only this is not drawn again when an answer
 * arrives: React compares what the reader function returns, and the text
 * did not change.
 */
export function useDraft(): [draft: string, setDraft: (text: string) => void] {
  return [useSyncExternalStore(subscribeThread, readDraft, () => EMPTY.draft), setDraft];
}

/**
 * The questions and their answers alone, for the part that draws the
 * conversation. Typing changes the half-typed text many times a second and
 * nothing else. A component that reads only this is not drawn again for it:
 * the list is the same object until a turn changes, and so is every turn
 * that did not change. Whether an answer is on its way can be read from the
 * list too: it is, exactly while one turn is "writing".
 */
export function useTurns(): readonly Turn[] {
  return useSyncExternalStore(subscribeThread, readTurns, () => EMPTY.turns);
}

/** The conversation as it is now, for code that is not a component. */
export function readThread(): Thread {
  return state;
}

function readDraft(): string {
  return state.draft;
}

function readTurns(): readonly Turn[] {
  return state.turns;
}

/** Be told each time readThread() changes. Returns the way to stop being told. */
export function subscribeThread(onChange: () => void): () => void {
  subscribers.add(onChange);
  return () => {
    subscribers.delete(onChange);
  };
}

/**
 * The length the limit counts: characters as the API will count them.
 * Python's len() counts an emoji as one, where a JavaScript string's length
 * says two. The text box's counter must use this too, so that the number on
 * screen and the refusal agree.
 */
export function countChars(text: string): number {
  return Array.from(text).length;
}

/** Keep what is typed. It stays through a page change and through a change between the sheet and the corner window. */
export function setDraft(text: string): void {
  if (text !== state.draft) change({ ...state, draft: text });
}

/**
 * Send what is in the text box. Nothing is sent, and the words stay in the
 * box, when there are no words, when there are more than 500 characters
 * (the chat then says why, behavior 29), or while an answer is on its way.
 * Otherwise the question shows at once as "writing" and the box is emptied.
 */
export function send(): SendResult {
  const question = state.draft.trim();
  if (question === "") return "empty";
  // The whole box is counted, not the trimmed question: it is what the counter beside the box shows.
  if (countChars(state.draft) > MAX_QUESTION_CHARS) return "too_long";
  if (pending) return "waiting";
  const id = nextId;
  nextId += 1;
  change({ ...state, turns: [...state.turns, { id, question, state: "writing" }], draft: "", waiting: true });
  ask(id);
  return "sent";
}

/** "Try again" on a failed turn: the same question is asked once more. False when there is nothing to try, or an answer is on its way. */
export function retry(id: number): boolean {
  return askAgain(id, "failed");
}

/** The reader agrees to an answer that tells of a chapter not yet read: the same question is asked again, spoilers allowed. */
export function showAnswer(id: number): boolean {
  return askAgain(id, "warning");
}

/** The reader declines that answer. Nothing is asked, so this also works while another answer is on its way. */
export function skipAnswer(id: number): boolean {
  if (stateOf(id) !== "warning") return false;
  change({ ...state, turns: turnsWith(id, moved("skipped")) });
  return true;
}

/**
 * For tests: an empty conversation, as after a reload, and a request still
 * on its way is given up. A test may pass its own client and its own time
 * limit. With none, the answers come from a new stand-in, so one test's
 * questions do not use up another's ten.
 */
export function resetThread(options: { client?: TalkClient; timeoutMs?: number } = {}): void {
  if (pending) clearTimeout(pending.timer);
  pending = null;
  client = options.client ?? defaultClient();
  timeoutMs = options.timeoutMs ?? REPLY_TIMEOUT_MS;
  nextId = 1;
  agreed.clear();
  change(blank(client));
}

function askAgain(id: number, from: "failed" | "warning"): boolean {
  if (pending || stateOf(id) !== from) return false;
  // Remembered for the turn, so that a failure after the reader's yes is tried again without a second warning.
  if (from === "warning") agreed.add(id);
  change({ ...state, turns: turnsWith(id, moved("writing")), waiting: true });
  ask(id);
  return true;
}

function stateOf(id: number): TurnState | undefined {
  return state.turns.find((t) => t.id === id)?.state;
}

/** The turns with one of them changed, as a new list. */
function turnsWith(id: number, next: (turn: Turn) => Turn): Turn[] {
  return state.turns.map((t) => (t.id === id ? next(t) : t));
}

/** A turn's question in another state. Not for "answered": only a checked answer makes that one. */
function moved(to: Exclude<TurnState, "answered">): (turn: Turn) => Turn {
  return ({ id, question }) => ({ id, question, state: to });
}

/** The interface language at this moment. <html lang> is the one place that says which is on (lib/i18n). */
function pageLang(): TalkRequest["lang"] {
  return document.documentElement.lang === "tl" ? "tl" : "en";
}

/** Ask the client for the answer to a turn that is already "writing", and start the clock. */
function ask(id: number): void {
  const at = state.turns.findIndex((t) => t.id === id);
  const request: TalkRequest = {
    question: state.turns[at].question,
    lang: pageLang(),
    allow_spoilers: agreed.has(id),
    // Only what was answered before this question. A question that failed, was declined or met a limit had no answer to send.
    history: state.turns.slice(0, at).flatMap((t): TalkExchange[] => (t.state === "answered" ? [{ question: t.question, answer: t.answer.text }] : [])),
  };
  const mine: Pending = { timer: setTimeout(() => settle(mine, id, null), timeoutMs) };
  pending = mine;
  let reply: Promise<TalkReply>;
  try {
    reply = Promise.resolve(client.ask(request));
  } catch (broken) {
    // A client that throws before it returns a promise: no answer arrived, like any other failure.
    reply = Promise.reject(broken);
  }
  reply.then(
    (arrived) => settle(mine, id, arrived),
    () => settle(mine, id, null),
  );
}

/** The request is over: an answer, a warning, "resting", or (null) nothing at all. */
function settle(request: Pending, id: number, reply: TalkReply | null): void {
  // Given up already: the time limit passed, or the conversation was reset. Too late to change anything.
  if (pending !== request) return;
  clearTimeout(request.timer);
  pending = null;
  change({ ...state, turns: turnsWith(id, (turn) => after(turn, reply)), waiting: false });
}

/** The turn once its reply is in. Whatever cannot be read as one of the three replies is a failure: nothing of it is shown. */
function after(turn: Turn, reply: TalkReply | null): Turn {
  try {
    switch (reply?.status) {
      case "answered":
        // The one place an answer enters the conversation, and it enters checked (non-negotiable 1).
        return { id: turn.id, question: turn.question, state: "answered", answer: checkAnswer(reply.answer) };
      case "spoiler_warning":
        return moved("warning")(turn);
      case "resting":
        return { id: turn.id, question: turn.question, state: "resting", opens: reply.opens };
    }
  } catch {
    // What came was not an answer (checkAnswer says so), or a quote in it was so malformed that the check broke on it.
  }
  return moved("failed")(turn);
}
