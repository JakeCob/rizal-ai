/**
 * Behaviors (plan 023): the stand-in that answers until the chatbot works.
 * - it calls nothing: no request leaves the browser
 * - it gives one sample answer, in the reader's language, with one quote in
 *   Rizal's Spanish; the passage says where it comes from and that it is
 *   Spanish
 * - three words steer it, so a tester can see every state: "spoiler" gets
 *   the warning until the reader agrees, "error" fails the first time and
 *   works when asked again, and the eleventh question of a visit gets
 *   "resting"
 * - agreeing to a spoiler and trying again after a failure do not use up one
 *   of the ten, and each stand-in counts its own visit
 * - it waits a moment before it answers, and a test can set the wait to none
 * - the corpus check: the passage is the first paragraph of chapter 1 of the
 *   Noli in Spanish, word for word as the API's ingest stores it, and the
 *   quote is in it. A corpus file that is missing fails the test.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { en } from "@/lib/i18n/en";
import { tl } from "@/lib/i18n/tl";
import { QUESTIONS_PER_VISIT, SAMPLE_PASSAGE_ID, SAMPLE_PASSAGE_TEXT, SAMPLE_QUOTE, STAND_IN_DELAY_MS, createStandIn } from "./standin";
import type { TalkClient, TalkReply, TalkRequest } from "./types";

const request = (question: string, more: Partial<TalkRequest> = {}): TalkRequest => ({
  question,
  lang: "en",
  allow_spoilers: false,
  history: [],
  ...more,
});

/** A stand-in that answers at once, so no test waits. */
const quick = (): TalkClient => createStandIn({ delayMs: 0 });

/** Ask plain questions until `n` of the visit's ten are used. */
async function use(client: TalkClient, n: number): Promise<TalkReply[]> {
  const replies: TalkReply[] = [];
  for (let i = 0; i < n; i += 1) replies.push(await client.ask(request(`Question ${i + 1}`)));
  return replies;
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the stand-in's answer", () => {
  it("is the sample, in English, with one quote and the passage it is from", async () => {
    const reply = await quick().ask(request("Who was Capitan Tiago?"));
    expect(reply).toEqual({
      status: "answered",
      answer: {
        text: `${en.talkSampleLead} ${SAMPLE_QUOTE}. ${en.talkSampleTail}`,
        quotes: [{ text: SAMPLE_QUOTE, passage_id: SAMPLE_PASSAGE_ID }],
        passages: [{ id: SAMPLE_PASSAGE_ID, text: SAMPLE_PASSAGE_TEXT, source: en.talkSampleSource, language: "es" }],
      },
    });
  });

  it("is in Tagalog for a reader in Tagalog, and the quote stays in Spanish", async () => {
    const reply = await quick().ask(request("Sino si Kapitan Tiago?", { lang: "tl" }));
    if (reply.status !== "answered") throw new Error(`expected an answer, got ${reply.status}`);
    expect(reply.answer.text).toBe(`${tl.talkSampleLead} ${SAMPLE_QUOTE}. ${tl.talkSampleTail}`);
    expect(reply.answer.passages[0].source).toBe(tl.talkSampleSource);
    expect(reply.answer.passages[0].language).toBe("es");
    expect(reply.answer.quotes[0].text).toBe(SAMPLE_QUOTE);
  });

  it("says its answers are samples, so the chat can say so on screen", () => {
    expect(quick().sample).toBe(true);
  });

  it("calls nothing", async () => {
    const fetchSpy = vi.fn();
    const xhrSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    vi.stubGlobal("XMLHttpRequest", xhrSpy);
    const client = quick();
    await client.ask(request("A plain question"));
    await client.ask(request("A spoiler, please"));
    await client.ask(request("An error, please")).catch(() => undefined);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(xhrSpy).not.toHaveBeenCalled();
  });

  it("has nothing to call with: it imports the two message files and its own types, and names no way out of the browser", () => {
    const source = readFileSync(path.join(__dirname, "standin.ts"), "utf8");
    const imported = [...source.matchAll(/^import .* from "(.+)";$/gm)].map((m) => m[1]);
    expect(imported).toEqual(["@/lib/i18n/en", "@/lib/i18n/tl", "./types"]);
    expect(source).not.toMatch(/\bfetch\b|XMLHttpRequest|sendBeacon|WebSocket|EventSource|\bimport\(|\brequire\(/);
  });
});

describe("the words that steer it", () => {
  it('warns for "spoiler" until the reader agrees, in any letter case', async () => {
    const client = quick();
    expect(await client.ask(request("Is this a SPOILER?"))).toEqual({ status: "spoiler_warning" });
    expect(await client.ask(request("Is this a SPOILER?"))).toEqual({ status: "spoiler_warning" });
    const agreed = await client.ask(request("Is this a SPOILER?", { allow_spoilers: true }));
    expect(agreed.status).toBe("answered");
  });

  it('fails for "error" the first time a question is asked, and answers when it is asked again', async () => {
    const client = quick();
    await expect(client.ask(request("Give me an Error"))).rejects.toThrow();
    expect((await client.ask(request("Give me an Error"))).status).toBe("answered");
  });

  it("fails each question with the word once, whatever was asked before", async () => {
    const client = quick();
    await expect(client.ask(request("error one"))).rejects.toThrow();
    // Another question's first time is still a first time.
    await expect(client.ask(request("error two"))).rejects.toThrow();
    expect((await client.ask(request("error one"))).status).toBe("answered");
    expect((await client.ask(request("error two"))).status).toBe("answered");
    // Sent as a new message later, it fails first again: a tester can see the failure as often as wanted.
    await expect(client.ask(request("error one"))).rejects.toThrow();
  });

  it("says it is resting from the eleventh question of a visit on", async () => {
    const client = quick();
    expect(QUESTIONS_PER_VISIT).toBe(10);
    const ten = await use(client, 10);
    expect(ten.map((r) => r.status)).toEqual(Array(10).fill("answered"));
    expect(await client.ask(request("The eleventh"))).toEqual({ status: "resting" });
    expect(await client.ask(request("The twelfth"))).toEqual({ status: "resting" });
  });

  it("counts a warning as one of the ten", async () => {
    const client = quick();
    for (let i = 0; i < 10; i += 1) expect((await client.ask(request(`spoiler ${i}`))).status).toBe("spoiler_warning");
    expect((await client.ask(request("One more"))).status).toBe("resting");
  });

  it("does not count agreeing to a spoiler, also when the ten are used up", async () => {
    const client = quick();
    await use(client, 9);
    expect((await client.ask(request("the spoiler"))).status).toBe("spoiler_warning");
    // The ten are used. Agreeing is the same question again: it is answered, as often as it is asked.
    expect((await client.ask(request("the spoiler", { allow_spoilers: true }))).status).toBe("answered");
    expect((await client.ask(request("the spoiler", { allow_spoilers: true }))).status).toBe("answered");
    expect((await client.ask(request("One more"))).status).toBe("resting");
  });

  it("does not count a failure, so trying again uses one and not two", async () => {
    const client = quick();
    await expect(client.ask(request("an error"))).rejects.toThrow();
    expect((await client.ask(request("an error"))).status).toBe("answered");
    const nine = await use(client, 9);
    expect(nine.map((r) => r.status)).toEqual(Array(9).fill("answered"));
    expect((await client.ask(request("One more"))).status).toBe("resting");
  });

  it("rests before anything else once the ten are used: no failure and no warning", async () => {
    const client = quick();
    await use(client, 10);
    expect(await client.ask(request("an error"))).toEqual({ status: "resting" });
    expect(await client.ask(request("a spoiler"))).toEqual({ status: "resting" });
  });

  it("counts each visit by itself", async () => {
    const first = quick();
    await use(first, 10);
    expect((await first.ask(request("One more"))).status).toBe("resting");
    expect((await quick().ask(request("A first question"))).status).toBe("answered");
  });
});

describe("the wait before it answers", () => {
  /** Whether the promise has settled yet, read without waiting for it. */
  function watch(promise: Promise<unknown>): { settled: () => string } {
    let state = "pending";
    promise.then(
      () => (state = "answered"),
      () => (state = "failed"),
    );
    return { settled: () => state };
  }

  it("is short, and the same for an answer and a failure", async () => {
    vi.useFakeTimers();
    expect(STAND_IN_DELAY_MS).toBeGreaterThanOrEqual(300);
    expect(STAND_IN_DELAY_MS).toBeLessThanOrEqual(1500);
    const client = createStandIn();
    const answer = watch(client.ask(request("A plain question")));
    const failure = watch(client.ask(request("An error")));
    await vi.advanceTimersByTimeAsync(STAND_IN_DELAY_MS - 1);
    expect([answer.settled(), failure.settled()]).toEqual(["pending", "pending"]);
    await vi.advanceTimersByTimeAsync(1);
    expect([answer.settled(), failure.settled()]).toEqual(["answered", "failed"]);
  });

  it("is as long as a test asks for", async () => {
    vi.useFakeTimers();
    const reply = watch(createStandIn({ delayMs: 50 }).ask(request("A plain question")));
    await vi.advanceTimersByTimeAsync(49);
    expect(reply.settled()).toBe("pending");
    await vi.advanceTimersByTimeAsync(1);
    expect(reply.settled()).toBe("answered");
  });

  it("is none at all when a test asks for none: no timer is started", async () => {
    vi.useFakeTimers();
    // With the clock stopped, only a stand-in that starts no timer can answer.
    expect((await quick().ask(request("A plain question"))).status).toBe("answered");
    expect(vi.getTimerCount()).toBe(0);
  });
});

/**
 * Non-negotiable 1 for the stand-in's own content: what it shows as Rizal's
 * is in the corpus. The file is the Gutenberg text the API ingests, tracked
 * in git with CRLF line ends and hard-wrapped lines, so it is folded here
 * the way the ingest folds it (apps/api/src/rizalai/corpus/gutenberg.py):
 * CRLF to LF, the book between Gutenberg's START and END lines, a paragraph
 * being a run of lines that each hold a visible character, its lines joined
 * by single spaces.
 */
describe("the corpus check", () => {
  const CORPUS = path.join(__dirname, "../../../api/data/raw/noli_es_rizal_1887.txt");

  function paragraphs(raw: string): string[] {
    const text = raw.replace(/^\uFEFF+/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    const start = text.indexOf("*** START");
    const from = start >= 0 ? text.indexOf("\n", start) + 1 : 0;
    const end = text.indexOf("*** END", from);
    const body = text.slice(from, end >= 0 ? end : text.length);
    return (body.match(/[^\n]*\S[^\n]*(?:\n[^\n]*\S[^\n]*)*/g) ?? []).map((p) => p.split(/\s+/).filter(Boolean).join(" "));
  }

  // Read inside the test: a missing file must be a failed test, not a skipped one.
  const book = () => paragraphs(readFileSync(CORPUS, "utf8"));

  it("finds the passage as exactly one paragraph of the Noli in Spanish", () => {
    const all = book();
    // The whole novel, not a stub of it: the ingest stores 4,217 passages from this file.
    expect(all.length).toBeGreaterThan(4000);
    expect(all.filter((p) => p === SAMPLE_PASSAGE_TEXT)).toHaveLength(1);
  });

  it("finds it as the first paragraph of chapter 1, as its source line says", () => {
    const all = book();
    const title = all.indexOf("UNA REUNIÓN");
    expect(title).toBeGreaterThan(0);
    expect(all[title - 1]).toBe("I");
    expect(all[title + 1]).toBe(SAMPLE_PASSAGE_TEXT);
    expect(en.talkSampleSource).toMatch(/chapter 1\b/);
    expect(tl.talkSampleSource).toMatch(/kabanata 1\b/);
  });

  it("finds the quote in the passage, letter for letter", () => {
    expect(SAMPLE_QUOTE.length).toBeGreaterThan(0);
    expect(SAMPLE_PASSAGE_TEXT.includes(SAMPLE_QUOTE)).toBe(true);
    expect(SAMPLE_QUOTE).toBe(
      "su casa, como su país, no cerraba las puertas á nadie, como no fuese al comercio ó á toda idea nueva ó atrevida",
    );
  });

  it("folds as the ingest does: hard-wrapped lines become one line with single spaces", () => {
    const raw = "front\r\n*** START OF THE BOOK ***\r\n\r\nI\r\n\r\nUNA REUNIÓN\r\n\r\nA fines  de\r\nOctubre,\tdon\r\n \r\nComo una\r\n*** END OF THE BOOK ***\r\nlicense\r\n";
    expect(paragraphs(raw)).toEqual(["I", "UNA REUNIÓN", "A fines de Octubre, don", "Como una"]);
  });
});
