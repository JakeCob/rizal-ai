/**
 * The client that asks the API for Piso's answers (plan 033):
 * - it posts the question to /talk with the visitor's session, and hands back what came
 * - it sends no more history than the API accepts: the last six exchanges, each answer cut to its cap
 * - "resting" comes back with when the chat opens again; a warning comes back as a warning
 * - anything else is no answer: a status that is not 200, an "answered" with no answer in it
 * - it is used only when the build says so and the app is not in mock mode
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { MAX_HISTORY_ANSWER_CHARS, MAX_HISTORY_TURNS, createLiveClient, talkIsLive } from "./live";
import type { TalkRequest } from "./types";

const ANSWER = { text: "Si Saturnina ang panganay.", quotes: [], passages: [{ id: "p1", text: "Saturnina, Paciano", source: "Mga tala", language: "tl" }] };
const ASK: TalkRequest = { question: "Sino ang panganay?", lang: "tl", allow_spoilers: false, history: [] };

function server(status: number, body: unknown) {
  const calls: { url: string; init: RequestInit }[] = [];
  const fetcher = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  });
  const client = createLiveClient({ baseUrl: "https://api.test", getToken: async () => "tok", fetcher });
  return { client, calls };
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("the live client", () => {
  it("posts the question with the session and returns the answer", async () => {
    const { client, calls } = server(200, { status: "answered", opens: null, answer: ANSWER });
    await expect(client.ask(ASK)).resolves.toEqual({ status: "answered", answer: ANSWER });
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("https://api.test/talk");
    expect(calls[0].init.method).toBe("POST");
    expect(calls[0].init.headers).toMatchObject({ Authorization: "Bearer tok", "Content-Type": "application/json" });
    expect(JSON.parse(String(calls[0].init.body))).toEqual(ASK);
    expect(client.sample).toBeFalsy();
  });

  it("sends only the last six exchanges, and cuts an answer that is over the cap", async () => {
    const { client, calls } = server(200, { status: "spoiler_warning", opens: null, answer: null });
    const history = Array.from({ length: 9 }, (_, i) => ({ question: `q${i}`, answer: i === 8 ? "a".repeat(MAX_HISTORY_ANSWER_CHARS + 50) : `a${i}` }));
    await expect(client.ask({ ...ASK, history })).resolves.toEqual({ status: "spoiler_warning" });
    const sent = JSON.parse(String(calls[0].init.body)).history;
    expect(sent).toHaveLength(MAX_HISTORY_TURNS);
    expect(sent[0].question).toBe("q3");
    expect(sent[5].answer).toHaveLength(MAX_HISTORY_ANSWER_CHARS);
  });

  it("says when the chat opens again", async () => {
    for (const opens of ["tomorrow", "next_month"] as const) {
      const { client } = server(200, { status: "resting", opens, answer: null });
      await expect(client.ask(ASK)).resolves.toEqual({ status: "resting", opens });
    }
  });

  it("has no answer when the API refuses, fails or sends an answer with nothing in it", async () => {
    for (const [status, body] of [
      [503, { detail: "no answer" }],
      [404, { detail: "the chat is not open" }],
      [422, { detail: [] }],
      [200, { status: "answered", opens: null, answer: null }],
      [200, { status: "something else" }],
    ] as const) {
      await expect(server(status, body).client.ask(ASK)).rejects.toThrow();
    }
  });

  it("has no answer when there is no session", async () => {
    const fetcher = vi.fn();
    const client = createLiveClient({ baseUrl: "https://api.test", getToken: async () => null, fetcher });
    await expect(client.ask(ASK)).rejects.toThrow();
    expect(fetcher).not.toHaveBeenCalled();
  });
});

describe("whether the chat is live", () => {
  it("is so only when the build says on and the app is not in mock mode", () => {
    vi.stubEnv("NEXT_PUBLIC_API_MODE", "");
    vi.stubEnv("NEXT_PUBLIC_TALK_LIVE", "");
    expect(talkIsLive()).toBe(false);
    vi.stubEnv("NEXT_PUBLIC_TALK_LIVE", "on");
    expect(talkIsLive()).toBe(true);
    vi.stubEnv("NEXT_PUBLIC_API_MODE", "mock");
    expect(talkIsLive()).toBe(false);
  });
});
