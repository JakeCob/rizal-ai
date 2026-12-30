/**
 * Behaviors (plan 023, behaviors 16, 22, 24 and 27 to 31): the conversation
 * with Piso, the AI character that speaks as Rizal, kept in memory only.
 * - it starts empty, the server's answer is empty, and every screen that
 *   reads it shows the same conversation, also after a move to another page
 * - the half-typed text is kept with it
 * - a text box can read the half-typed text alone, and the part that draws
 *   the conversation the turns alone, so typing does not draw the
 *   conversation again and an answer does not draw the text box again
 * - an answer is on its way exactly while one turn is "writing"
 * - a question is sent only when it has words, is at most 500 characters
 *   (counted as the API will count them) and no answer is on its way; a
 *   message that is too long keeps its words and says why it was not sent
 * - a sent question shows at once as "writing", the text box's words are
 *   gone, and the client is asked in the page's language with the answered
 *   questions before it as the history
 * - an answer shows whole, in one change, and holds only the quotes that
 *   passed the check; a warning shows with no answer, and the answer comes
 *   only if the reader agrees; "resting" gives no answer
 * - an answer that does not arrive, or does not arrive within 20 seconds,
 *   makes the turn "failed"; "try again" asks the same question; a reply
 *   that comes too late changes nothing
 * - nothing of it is written to the browser's storage, and after a reload
 *   it is gone
 */
import { act, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { en } from "@/lib/i18n/en";
import { SAMPLE_PASSAGE_ID, SAMPLE_QUOTE, STAND_IN_DELAY_MS, createStandIn } from "./standin";
import {
  MAX_QUESTION_CHARS,
  REPLY_TIMEOUT_MS,
  countChars,
  readThread,
  resetThread,
  retry,
  send,
  setDraft,
  showAnswer,
  skipAnswer,
  subscribeThread,
  useDraft,
  useThread,
  useTurns,
} from "./thread";
import type { TalkAnswer, TalkClient, TalkReply, TalkRequest } from "./types";

const PASSAGE = { id: "p1", text: "Capitán Tiago daba una cena en Binondo.", source: "Noli Me Tángere, chapter 1", language: "es" as const };
const ANSWER: TalkAnswer = {
  text: "He wrote that Tiago daba una cena, and all of Manila came.",
  quotes: [{ text: "daba una cena", passage_id: "p1" }],
  passages: [PASSAGE],
};
const answered = (answer: TalkAnswer = ANSWER): TalkReply => ({ status: "answered", answer });

/** A client that answers only when the test says so, and keeps every request it was given. */
function byHand() {
  const asked: { request: TalkRequest; answer: (reply: TalkReply) => void; fail: () => void }[] = [];
  const client: TalkClient = {
    ask: (request) =>
      new Promise<TalkReply>((answer, fail) => {
        asked.push({ request, answer, fail: () => fail(new Error("no answer")) });
      }),
  };
  return { client, asked };
}

/** Let the promise callbacks run: a reply reaches the store a moment after the client settles it. */
async function settled(): Promise<void> {
  for (let i = 0; i < 5; i += 1) await Promise.resolve();
}

/** Type a question and send it. */
function say(text: string) {
  setDraft(text);
  return send();
}

const states = () => readThread().turns.map((t) => t.state);

beforeEach(() => {
  vi.useFakeTimers();
  document.documentElement.lang = "en";
});

afterEach(() => {
  resetThread();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("the conversation at the start", () => {
  it("is empty: no turns, no half-typed text, no answer on its way", () => {
    resetThread();
    expect(readThread()).toEqual({ turns: [], draft: "", waiting: false, sample: true });
  });

  it("asks the API and not the stand-in when the build says the chat is live (plan 033)", () => {
    vi.stubEnv("NEXT_PUBLIC_API_MODE", "");
    vi.stubEnv("NEXT_PUBLIC_TALK_LIVE", "on");
    resetThread();
    expect(readThread().sample).toBe(false);
    vi.unstubAllEnvs();
    resetThread();
    expect(readThread().sample).toBe(true);
  });

  it("says its answers are samples only while the client says so", () => {
    resetThread();
    expect(readThread().sample).toBe(true);
    resetThread({ client: byHand().client });
    expect(readThread().sample).toBe(false);
  });
});

describe("the screens that read it", () => {
  function Probe({ name }: { name: string }) {
    const thread = useThread();
    return (
      <p data-testid={name}>
        {thread.turns.map((t) => `${t.question}=${t.state}`).join(",")}|{thread.draft}|{String(thread.waiting)}
      </p>
    );
  }

  it("show the same conversation and follow it, as the window and the Talk page do", async () => {
    const { client, asked } = byHand();
    resetThread({ client });
    render(
      <>
        <Probe name="window" />
        <Probe name="page" />
      </>,
    );
    const both = () => ["window", "page"].map((name) => screen.getByTestId(name).textContent);
    expect(both()).toEqual(["||false", "||false"]);
    act(() => setDraft("Who was"));
    expect(both()).toEqual(["|Who was|false", "|Who was|false"]);
    act(() => void say("Who was Tiago?"));
    expect(both()).toEqual(["Who was Tiago?=writing||true", "Who was Tiago?=writing||true"]);
    await act(async () => {
      asked[0].answer(answered());
      await settled();
    });
    expect(both()).toEqual(["Who was Tiago?=answered||false", "Who was Tiago?=answered||false"]);
  });

  it("find the conversation and the half-typed text again after a move to another page", async () => {
    const { client, asked } = byHand();
    resetThread({ client });
    const first = render(<Probe name="works" />);
    act(() => void say("Who was Tiago?"));
    await act(async () => {
      asked[0].answer(answered());
      await settled();
    });
    act(() => setDraft("And his dau"));
    // Leaving a page takes its components away. The conversation is not in them.
    first.unmount();
    render(<Probe name="life" />);
    expect(screen.getByTestId("life").textContent).toBe("Who was Tiago?=answered|And his dau|false");
  });

  it("get an empty conversation from the server, whatever the store holds", () => {
    resetThread({ client: byHand().client });
    say("Who was Tiago?");
    setDraft("half");
    expect(readThread().turns).toHaveLength(1);
    // React puts an empty comment between two pieces of text on the server. They are not part of what is read.
    const served = renderToString(<Probe name="server" />).replace(/<!-- -->/g, "");
    expect(served).toBe('<p data-testid="server">||false</p>');
  });
});

describe("being told of a change", () => {
  it("happens once for each change, until the listener says stop", () => {
    resetThread({ client: byHand().client });
    const told = vi.fn();
    const stop = subscribeThread(told);
    setDraft("a question");
    expect(told).toHaveBeenCalledTimes(1);
    // The same text again is no change.
    setDraft("a question");
    expect(told).toHaveBeenCalledTimes(1);
    send();
    // One change for the whole of a sending: the turn, the emptied box and the waiting.
    expect(told).toHaveBeenCalledTimes(2);
    stop();
    setDraft("no one listens");
    expect(told).toHaveBeenCalledTimes(2);
  });

  it("reaches every listener, also when one of them stops listening while being told", () => {
    resetThread({ client: byHand().client });
    const order: string[] = [];
    const stopFirst = subscribeThread(() => {
      order.push("first");
      stopFirst();
    });
    subscribeThread(() => order.push("second"));
    setDraft("a");
    setDraft("b");
    expect(order).toEqual(["first", "second", "second"]);
  });
});

describe("the half-typed text by itself, for a text box", () => {
  /** A text box as the chat's will be: it shows the text, and typing changes it. */
  function Box({ name, drawn }: { name: string; drawn?: () => void }) {
    const [draft, setTyped] = useDraft();
    drawn?.();
    return <textarea aria-label={name} value={draft} onChange={(event) => setTyped(event.target.value)} />;
  }
  const box = (name: string) => screen.getByRole<HTMLTextAreaElement>("textbox", { name });

  it("is a pair as useState gives: the text, and the way to change it for every screen", () => {
    resetThread({ client: byHand().client });
    render(
      <>
        <Box name="sheet" />
        <Box name="corner" />
      </>,
    );
    expect(box("sheet").value).toBe("");
    act(() => setDraft("Who was"));
    expect([box("sheet").value, box("corner").value]).toEqual(["Who was", "Who was"]);
    // Typing in one is typing in the store: the other shows it, and so does the conversation.
    act(() => {
      const typed = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!;
      typed.call(box("sheet"), "Who was Tiago?");
      box("sheet").dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(readThread().draft).toBe("Who was Tiago?");
    expect(box("corner").value).toBe("Who was Tiago?");
  });

  it("is empty again once the question is sent", () => {
    resetThread({ client: byHand().client });
    render(<Box name="sheet" />);
    act(() => setDraft("Who was Tiago?"));
    act(() => void send());
    expect(box("sheet").value).toBe("");
  });

  it("is not drawn again for an answer: only the text itself makes the box draw", async () => {
    const { client, asked } = byHand();
    resetThread({ client });
    say("Who was Tiago?");
    let draws = 0;
    render(<Box name="sheet" drawn={() => (draws += 1)} />);
    const before = draws;
    await act(async () => {
      asked[0].answer(answered());
      await settled();
    });
    expect(states()).toEqual(["answered"]);
    expect(draws).toBe(before);
    act(() => setDraft("And then?"));
    expect(draws).toBe(before + 1);
  });

  it("is empty on the server", () => {
    resetThread({ client: byHand().client });
    setDraft("half typed");
    function Shown() {
      return <p>{useDraft()[0]}</p>;
    }
    expect(renderToString(<Shown />)).toBe("<p></p>");
  });
});

describe("the questions and their answers by themselves, for the part that draws the conversation", () => {
  /** The conversation's list as the chat will draw it. */
  function Log({ drawn }: { drawn?: () => void }) {
    const turns = useTurns();
    drawn?.();
    return (
      <ol aria-label="log">
        {turns.map((t) => (
          <li key={t.id}>{`${t.question}=${t.state}`}</li>
        ))}
      </ol>
    );
  }
  const rows = () => screen.queryAllByRole("listitem").map((row) => row.textContent);

  it("is the turns, oldest first, and follows them", async () => {
    const { client, asked } = byHand();
    resetThread({ client });
    render(<Log />);
    expect(rows()).toEqual([]);
    act(() => void say("One"));
    expect(rows()).toEqual(["One=writing"]);
    await act(async () => {
      asked[0].answer(answered());
      await settled();
    });
    act(() => void say("Two"));
    expect(rows()).toEqual(["One=answered", "Two=writing"]);
  });

  it("is not drawn again while the reader types: only the conversation itself makes it draw", async () => {
    const { client, asked } = byHand();
    resetThread({ client });
    say("One");
    let draws = 0;
    render(<Log drawn={() => (draws += 1)} />);
    const before = draws;
    act(() => setDraft("A"));
    act(() => setDraft("An"));
    act(() => setDraft("And then?"));
    expect(readThread().draft).toBe("And then?");
    expect(draws).toBe(before);
    await act(async () => {
      asked[0].answer(answered());
      await settled();
    });
    expect(draws).toBe(before + 1);
    expect(rows()).toEqual(["One=answered"]);
  });

  it("is empty on the server, whatever the store holds", () => {
    resetThread({ client: byHand().client });
    say("One");
    expect(readThread().turns).toHaveLength(1);
    expect(renderToString(<Log />)).toBe('<ol aria-label="log"></ol>');
  });
});

describe("whether an answer is on its way", () => {
  it("is so exactly while one turn is writing, at every change, so the list of turns alone can say it", async () => {
    const { client, asked } = byHand();
    resetThread({ client, timeoutMs: 1_000 });
    const seen: boolean[] = [];
    const wrong: string[] = [];
    const stop = subscribeThread(() => {
      const { turns, waiting } = readThread();
      const writing = turns.filter((t) => t.state === "writing").length;
      seen.push(waiting);
      if (writing > 1 || waiting !== (writing === 1)) wrong.push(`change ${seen.length}: waiting ${waiting}, ${writing} writing`);
    });
    say("One");
    asked[0].answer(answered());
    await settled();
    say("Two");
    asked[1].fail();
    await settled();
    retry(2);
    asked[2].answer({ status: "spoiler_warning" });
    await settled();
    showAnswer(2);
    await vi.advanceTimersByTimeAsync(1_000);
    retry(2);
    asked[4].answer({ status: "resting" });
    await settled();
    say("Three");
    asked[5].answer({ status: "spoiler_warning" });
    await settled();
    skipAnswer(3);
    stop();
    expect(states()).toEqual(["answered", "resting", "skipped"]);
    expect(wrong).toEqual([]);
    // Typed, sent, answered; typed, sent, failed; tried again, warned; agreed, out of time; tried again, resting; typed, sent, warned, declined.
    expect(seen).toEqual([false, true, false, false, true, false, true, false, true, false, true, false, false, true, false, false]);
  });
});

describe("the half-typed text, kept", () => {
  it("is not in a component: it is there again after the components are gone", () => {
    resetThread({ client: byHand().client });
    function Box() {
      return <p data-testid="box">{useThread().draft}</p>;
    }
    const first = render(<Box />);
    act(() => setDraft("half typed"));
    first.unmount();
    render(<Box />);
    expect(screen.getByTestId("box").textContent).toBe("half typed");
  });
});

describe("the half-typed text", () => {
  it("is kept as typed, spaces and all", () => {
    resetThread({ client: byHand().client });
    setDraft("  Who was ");
    expect(readThread().draft).toBe("  Who was ");
  });

  it("tells no one when it did not change", () => {
    resetThread({ client: byHand().client });
    setDraft("same");
    const before = readThread();
    setDraft("same");
    expect(readThread()).toBe(before);
  });
});

describe("what stays the same object, so a screen can draw only what changed", () => {
  it("is every turn and their list while the reader types", async () => {
    const { client, asked } = byHand();
    resetThread({ client });
    say("Who was Tiago?");
    asked[0].answer(answered());
    await settled();
    const { turns } = readThread();
    setDraft("And his dau");
    setDraft("And his daughter?");
    expect(readThread().turns).toBe(turns);
    expect(readThread().turns[0]).toBe(turns[0]);
  });

  it("is every other turn when one turn gets its answer", async () => {
    const { client, asked } = byHand();
    resetThread({ client });
    say("One");
    asked[0].answer(answered());
    await settled();
    say("Two");
    const [one, two] = readThread().turns;
    asked[1].answer(answered());
    await settled();
    expect(readThread().turns[0]).toBe(one);
    expect(readThread().turns[1]).not.toBe(two);
    expect(states()).toEqual(["answered", "answered"]);
  });
});

describe("sending", () => {
  it.each([["", "nothing"], ["   ", "spaces"], [" \n\t ", "blank lines"]])("refuses %j: %s is not a question", (text) => {
    const { client, asked } = byHand();
    resetThread({ client });
    expect(say(text)).toBe("empty");
    expect(readThread().turns).toEqual([]);
    expect(readThread().draft).toBe(text);
    expect(readThread().waiting).toBe(false);
    expect(asked).toHaveLength(0);
  });

  it("refuses a message over 500 characters, keeps its words and says why", () => {
    const { client, asked } = byHand();
    resetThread({ client });
    expect(MAX_QUESTION_CHARS).toBe(500);
    const long = "a".repeat(501);
    expect(say(long)).toBe("too_long");
    expect(readThread().draft).toBe(long);
    expect(readThread().turns).toEqual([]);
    expect(readThread().waiting).toBe(false);
    expect(asked).toHaveLength(0);
  });

  it("sends a message of exactly 500 characters", () => {
    const { client, asked } = byHand();
    resetThread({ client });
    const full = "a".repeat(500);
    expect(say(full)).toBe("sent");
    expect(asked[0].request.question).toBe(full);
  });

  it("counts what is in the box, spaces at the ends too, so the count on screen and the refusal agree", () => {
    const { client } = byHand();
    resetThread({ client });
    const padded = `${"a".repeat(499)}  `;
    expect(countChars(padded)).toBe(501);
    expect(say(padded)).toBe("too_long");
    expect(readThread().draft).toBe(padded);
  });

  it("counts characters as the API will: an accented letter is one, and so is an emoji", () => {
    const { client, asked } = byHand();
    resetThread({ client });
    expect(countChars("país")).toBe(4);
    // One emoji is two units of a JavaScript string, and one character to Python's len().
    expect("📖".length).toBe(2);
    expect(countChars("📖")).toBe(1);
    expect(countChars("")).toBe(0);
    expect(say("📖".repeat(500))).toBe("sent");
    expect(asked).toHaveLength(1);
    resetThread({ client });
    expect(say("📖".repeat(501))).toBe("too_long");
  });

  it("shows the question at once as writing, empties the box and asks the client", () => {
    const { client, asked } = byHand();
    resetThread({ client });
    expect(say("  Who was Capitan Tiago?\n")).toBe("sent");
    expect(readThread()).toEqual({
      turns: [{ id: 1, question: "Who was Capitan Tiago?", state: "writing" }],
      draft: "",
      waiting: true,
      sample: false,
    });
    expect(asked).toHaveLength(1);
    expect(asked[0].request).toEqual({ question: "Who was Capitan Tiago?", lang: "en", allow_spoilers: false, history: [] });
  });

  it("refuses a second question while an answer is on its way, and keeps its words", async () => {
    const { client, asked } = byHand();
    resetThread({ client });
    say("The first");
    expect(say("The second")).toBe("waiting");
    expect(readThread().draft).toBe("The second");
    expect(readThread().turns).toHaveLength(1);
    expect(asked).toHaveLength(1);
    asked[0].answer(answered());
    await settled();
    expect(send()).toBe("sent");
    expect(readThread().turns.map((t) => t.question)).toEqual(["The first", "The second"]);
    expect(asked).toHaveLength(2);
  });

  it("says a long message is too long even while an answer is on its way", () => {
    const { client } = byHand();
    resetThread({ client });
    say("The first");
    expect(say("b".repeat(501))).toBe("too_long");
  });

  it("gives each turn its own number", async () => {
    const { client, asked } = byHand();
    resetThread({ client });
    say("One");
    asked[0].answer(answered());
    await settled();
    say("Two");
    expect(readThread().turns.map((t) => t.id)).toEqual([1, 2]);
  });

  it("asks in the language the page is in at that moment", async () => {
    const { client, asked } = byHand();
    resetThread({ client });
    document.documentElement.lang = "tl";
    say("Sino si Kapitan Tiago?");
    expect(asked[0].request.lang).toBe("tl");
    asked[0].fail();
    await settled();
    // The reader goes back to English before trying again: the answer should come in English.
    document.documentElement.lang = "en";
    retry(1);
    expect(asked[1].request.lang).toBe("en");
  });
});

describe("an answer", () => {
  it("shows whole, in one change, with its passages", async () => {
    const { client, asked } = byHand();
    resetThread({ client });
    say("Who was Tiago?");
    // Every state of the store a screen is shown, each once however often React draws it.
    const seen: ReturnType<typeof readThread>[] = [];
    const Watch = () => {
      const thread = useThread();
      if (!seen.includes(thread)) seen.push(thread);
      return null;
    };
    render(<Watch />);
    await act(async () => {
      asked[0].answer(answered());
      await settled();
    });
    // Writing, then the answer: never a half answer, and the answer is added once.
    expect(seen.map((thread) => thread.turns.map((t) => t.state))).toEqual([["writing"], ["answered"]]);
    expect(readThread().waiting).toBe(false);
    expect(readThread().turns[0]).toEqual({
      id: 1,
      question: "Who was Tiago?",
      state: "answered",
      answer: {
        text: ANSWER.text,
        passages: [PASSAGE],
        quotes: [{ text: "daba una cena", passage_id: "p1", language: "es", source: PASSAGE.source }],
      },
    });
  });

  it("holds only the quotes that passed the check: a quote that is not in its passage is no quote", async () => {
    const { client, asked } = byHand();
    resetThread({ client });
    say("Who was Tiago?");
    const forged: TalkAnswer = {
      text: "He wrote that Tiago daba una cena, and that todo Manila estaba allí.",
      quotes: [
        { text: "todo Manila estaba allí", passage_id: "p1" },
        { text: "daba una cena", passage_id: "p1" },
        { text: "Daba una cena", passage_id: "p1" },
        { text: "daba una cena", passage_id: "p9" },
      ],
      passages: [PASSAGE],
    };
    asked[0].answer(answered(forged));
    await settled();
    const turn = readThread().turns[0];
    if (turn.state !== "answered") throw new Error(`expected an answer, got ${turn.state}`);
    expect(turn.answer.quotes).toEqual([{ text: "daba una cena", passage_id: "p1", language: "es", source: PASSAGE.source }]);
    // The forged words are still in the sentences, as the character's plain text.
    expect(turn.answer.text).toBe(forged.text);
  });

  it("stops the clock: nothing fails later", async () => {
    const { client, asked } = byHand();
    resetThread({ client });
    say("Who was Tiago?");
    asked[0].answer(answered());
    await settled();
    expect(vi.getTimerCount()).toBe(0);
    await vi.advanceTimersByTimeAsync(REPLY_TIMEOUT_MS * 2);
    expect(states()).toEqual(["answered"]);
  });
});

describe("the history sent with a question", () => {
  it("is the questions that were answered before it, with their answers, in order, and nothing else", async () => {
    const { client, asked } = byHand();
    resetThread({ client });

    say("First, answered");
    asked[0].answer(answered());
    await settled();

    say("Second, failed");
    asked[1].fail();
    await settled();

    say("Third, a warning that is skipped");
    asked[2].answer({ status: "spoiler_warning" });
    await settled();
    skipAnswer(3);

    say("Fourth, a warning left open");
    asked[3].answer({ status: "spoiler_warning" });
    await settled();

    say("Fifth, resting");
    asked[4].answer({ status: "resting" });
    await settled();

    const other: TalkAnswer = { text: "Another answer, with no quote.", quotes: [], passages: [] };
    say("Sixth, answered");
    asked[5].answer(answered(other));
    await settled();

    say("Seventh");
    expect(states()).toEqual(["answered", "failed", "skipped", "warning", "resting", "answered", "writing"]);
    expect(asked[6].request.history).toEqual([
      { question: "First, answered", answer: ANSWER.text },
      { question: "Sixth, answered", answer: other.text },
    ]);
    expect(asked[0].request.history).toEqual([]);
    expect(asked[5].request.history).toEqual([{ question: "First, answered", answer: ANSWER.text }]);
  });

  it("of a question asked again is what came before that question, not after it", async () => {
    const { client, asked } = byHand();
    resetThread({ client });
    say("First, answered");
    asked[0].answer(answered());
    await settled();
    say("Second, failed");
    asked[1].fail();
    await settled();
    say("Third, answered");
    asked[2].answer(answered());
    await settled();
    expect(retry(2)).toBe(true);
    expect(asked[3].request.question).toBe("Second, failed");
    expect(asked[3].request.history).toEqual([{ question: "First, answered", answer: ANSWER.text }]);
  });
});

describe("a warning before a chapter not yet read", () => {
  async function warned() {
    const { client, asked } = byHand();
    resetThread({ client });
    say("How does it end?");
    asked[0].answer({ status: "spoiler_warning" });
    await settled();
    return asked;
  }

  it("shows with no answer, and nothing is on its way", async () => {
    await warned();
    expect(readThread().turns).toEqual([{ id: 1, question: "How does it end?", state: "warning" }]);
    expect(readThread().waiting).toBe(false);
  });

  it("gives the answer only when the reader agrees: the same question is asked again, spoilers allowed", async () => {
    const asked = await warned();
    expect(showAnswer(1)).toBe(true);
    expect(states()).toEqual(["writing"]);
    expect(readThread().waiting).toBe(true);
    expect(asked).toHaveLength(2);
    expect(asked[1].request).toEqual({ question: "How does it end?", lang: "en", allow_spoilers: true, history: [] });
    asked[1].answer(answered());
    await settled();
    expect(states()).toEqual(["answered"]);
    expect(readThread().waiting).toBe(false);
  });

  it("gives no answer when the reader says no, and asks for none", async () => {
    const asked = await warned();
    expect(skipAnswer(1)).toBe(true);
    expect(readThread().turns).toEqual([{ id: 1, question: "How does it end?", state: "skipped" }]);
    expect(asked).toHaveLength(1);
    // The choice is made: it cannot be made again.
    expect(showAnswer(1)).toBe(false);
    expect(skipAnswer(1)).toBe(false);
    expect(states()).toEqual(["skipped"]);
    expect(asked).toHaveLength(1);
  });

  it("keeps the reader's yes when the answer then fails: trying again does not warn again", async () => {
    const asked = await warned();
    showAnswer(1);
    asked[1].fail();
    await settled();
    expect(states()).toEqual(["failed"]);
    expect(retry(1)).toBe(true);
    expect(asked[2].request.allow_spoilers).toBe(true);
  });

  it("can be chosen later, after other questions", async () => {
    const asked = await warned();
    say("Who was Tiago?");
    asked[1].answer(answered());
    await settled();
    expect(showAnswer(1)).toBe(true);
    expect(states()).toEqual(["writing", "answered"]);
    // What was answered after it is not part of what came before it.
    expect(asked[2].request.history).toEqual([]);
  });

  it("cannot be agreed to while another answer is on its way, but can be declined", async () => {
    const asked = await warned();
    say("Who was Tiago?");
    expect(showAnswer(1)).toBe(false);
    expect(states()).toEqual(["warning", "writing"]);
    expect(asked).toHaveLength(2);
    expect(skipAnswer(1)).toBe(true);
    expect(states()).toEqual(["skipped", "writing"]);
    expect(readThread().waiting).toBe(true);
  });

  it("is the only thing the two choices act on", async () => {
    const { client, asked } = byHand();
    resetThread({ client });
    say("Who was Tiago?");
    asked[0].answer(answered());
    await settled();
    const before = readThread();
    for (const id of [1, 2, 0, -1]) {
      expect(showAnswer(id)).toBe(false);
      expect(skipAnswer(id)).toBe(false);
    }
    expect(readThread()).toBe(before);
    expect(asked).toHaveLength(1);
  });

  it("shows again if the client warns again", async () => {
    const asked = await warned();
    showAnswer(1);
    asked[1].answer({ status: "spoiler_warning" });
    await settled();
    expect(states()).toEqual(["warning"]);
  });
});

describe("an answer that does not arrive", () => {
  it("makes the turn failed and keeps the question", async () => {
    const { client, asked } = byHand();
    resetThread({ client });
    say("Who was Tiago?");
    asked[0].fail();
    await settled();
    expect(readThread().turns).toEqual([{ id: 1, question: "Who was Tiago?", state: "failed" }]);
    expect(readThread().waiting).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("is asked for again with the same question when the reader tries again", async () => {
    const { client, asked } = byHand();
    resetThread({ client });
    say("Who was Tiago?");
    asked[0].fail();
    await settled();
    setDraft("half typed meanwhile");
    expect(retry(1)).toBe(true);
    expect(readThread().turns).toEqual([{ id: 1, question: "Who was Tiago?", state: "writing" }]);
    expect(readThread().waiting).toBe(true);
    expect(asked[1].request).toEqual(asked[0].request);
    // Trying again is not typing: the reader's new words are still in the box.
    expect(readThread().draft).toBe("half typed meanwhile");
    asked[1].answer(answered());
    await settled();
    expect(states()).toEqual(["answered"]);
  });

  it("can only be tried again when it failed, and not while another answer is on its way", async () => {
    const { client, asked } = byHand();
    resetThread({ client });
    say("One");
    asked[0].fail();
    await settled();
    say("Two");
    // Two is on its way.
    expect(retry(1)).toBe(false);
    expect(retry(2)).toBe(false);
    expect(retry(7)).toBe(false);
    asked[1].answer(answered());
    await settled();
    expect(retry(2)).toBe(false);
    expect(asked).toHaveLength(2);
    expect(states()).toEqual(["failed", "answered"]);
  });

  it("is also a client that breaks at once", async () => {
    resetThread({
      client: {
        ask: () => {
          throw new Error("broken");
        },
      },
    });
    expect(say("Who was Tiago?")).toBe("sent");
    await settled();
    expect(readThread().turns).toEqual([{ id: 1, question: "Who was Tiago?", state: "failed" }]);
    expect(readThread().waiting).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  });

  it.each([
    ["nothing", undefined],
    ["a reply of a kind the chat does not know", { status: "streaming" }],
    ["an answer with no answer in it", { status: "answered" }],
    ["an answer whose quotes are not a list", { status: "answered", answer: { text: "Words.", quotes: null, passages: [] } }],
    // The next two have no quote that would trip the check, so only the look at the answer's three parts stops them.
    ["an answer whose sentences are not text", { status: "answered", answer: { text: 5, quotes: [], passages: [] } }],
    ["an answer with no list of passages", { status: "answered", answer: { text: "Words.", quotes: [] } }],
  ])("is also %s for a reply: nothing of it is shown", async (_what, reply) => {
    const { client, asked } = byHand();
    resetThread({ client });
    say("Who was Tiago?");
    asked[0].answer(reply as never);
    await settled();
    expect(readThread().turns).toEqual([{ id: 1, question: "Who was Tiago?", state: "failed" }]);
    expect(readThread().waiting).toBe(false);
  });
});

describe("resting", () => {
  it("gives no answer, and the reader can still write and send", async () => {
    const { client, asked } = byHand();
    resetThread({ client });
    say("One too many");
    asked[0].answer({ status: "resting" });
    await settled();
    expect(readThread().turns).toEqual([{ id: 1, question: "One too many", state: "resting" }]);
    expect(readThread().waiting).toBe(false);
    expect(retry(1)).toBe(false);
    expect(say("And another")).toBe("sent");
    expect(asked).toHaveLength(2);
  });

  it("keeps when the chat opens again, for the line that says so (plan 033)", async () => {
    const { client, asked } = byHand();
    resetThread({ client });
    say("At the day's limit");
    asked[0].answer({ status: "resting", opens: "tomorrow" });
    await settled();
    say("At the month's budget");
    asked[1].answer({ status: "resting", opens: "next_month" });
    await settled();
    expect(readThread().turns.map((t) => (t.state === "resting" ? t.opens : null))).toEqual(["tomorrow", "next_month"]);
  });
});

describe("the time limit for an answer", () => {
  it("is 20 seconds: then the turn is failed and the reader can go on", async () => {
    const { client } = byHand();
    resetThread({ client });
    expect(REPLY_TIMEOUT_MS).toBe(20_000);
    say("Who was Tiago?");
    await vi.advanceTimersByTimeAsync(19_999);
    expect(states()).toEqual(["writing"]);
    expect(readThread().waiting).toBe(true);
    await vi.advanceTimersByTimeAsync(1);
    expect(states()).toEqual(["failed"]);
    expect(readThread().waiting).toBe(false);
    expect(say("Another question")).toBe("sent");
  });

  it("can be set by a test", async () => {
    const { client } = byHand();
    resetThread({ client, timeoutMs: 50 });
    say("Who was Tiago?");
    await vi.advanceTimersByTimeAsync(49);
    expect(states()).toEqual(["writing"]);
    await vi.advanceTimersByTimeAsync(1);
    expect(states()).toEqual(["failed"]);
  });

  it("goes back to 20 seconds when a test stops setting it", async () => {
    resetThread({ client: byHand().client, timeoutMs: 50 });
    const { client } = byHand();
    resetThread({ client });
    say("Who was Tiago?");
    await vi.advanceTimersByTimeAsync(50);
    expect(states()).toEqual(["writing"]);
  });

  it.each([
    ["answer", (late: { answer: (r: TalkReply) => void }) => late.answer(answered())],
    ["warning", (late: { answer: (r: TalkReply) => void }) => late.answer({ status: "spoiler_warning" })],
    ["failure", (late: { fail: () => void }) => late.fail()],
  ])("lets a late %s change nothing", async (_what, arrive) => {
    const { client, asked } = byHand();
    resetThread({ client });
    say("Who was Tiago?");
    await vi.advanceTimersByTimeAsync(REPLY_TIMEOUT_MS);
    const before = readThread();
    arrive(asked[0]);
    await settled();
    expect(readThread()).toBe(before);
    expect(states()).toEqual(["failed"]);
  });

  it("lets a late answer change nothing while the same question is being tried again", async () => {
    const { client, asked } = byHand();
    resetThread({ client });
    say("Who was Tiago?");
    await vi.advanceTimersByTimeAsync(REPLY_TIMEOUT_MS);
    retry(1);
    const late: TalkAnswer = { text: "The late answer.", quotes: [], passages: [] };
    asked[0].answer(answered(late));
    await settled();
    // Still waiting for the second asking: the first one was given up.
    expect(states()).toEqual(["writing"]);
    expect(readThread().waiting).toBe(true);
    asked[1].answer(answered());
    await settled();
    const turn = readThread().turns[0];
    expect(turn.state === "answered" && turn.answer.text).toBe(ANSWER.text);
  });

  it("lets a late answer change nothing while another question is on its way", async () => {
    const { client, asked } = byHand();
    resetThread({ client });
    say("One");
    await vi.advanceTimersByTimeAsync(REPLY_TIMEOUT_MS);
    say("Two");
    asked[0].answer(answered());
    await settled();
    expect(states()).toEqual(["failed", "writing"]);
    expect(readThread().waiting).toBe(true);
    // And the second question's own clock still runs from its own start.
    await vi.advanceTimersByTimeAsync(REPLY_TIMEOUT_MS - 1);
    expect(states()).toEqual(["failed", "writing"]);
    await vi.advanceTimersByTimeAsync(1);
    expect(states()).toEqual(["failed", "failed"]);
  });
});

describe("a reset, for tests", () => {
  it("empties the conversation and tells whoever reads it", async () => {
    const { client, asked } = byHand();
    resetThread({ client });
    say("Who was Tiago?");
    asked[0].answer(answered());
    await settled();
    setDraft("half");
    const Probe = () => <p data-testid="probe">{useThread().turns.length}:{useThread().draft}</p>;
    render(<Probe />);
    expect(screen.getByTestId("probe").textContent).toBe("1:half");
    act(() => resetThread({ client }));
    expect(screen.getByTestId("probe").textContent).toBe("0:");
    expect(readThread()).toEqual({ turns: [], draft: "", waiting: false, sample: false });
  });

  it("forgets a reader's yes to a spoiler: the new conversation's first question is asked without it", async () => {
    const { client, asked } = byHand();
    resetThread({ client });
    say("How does it end?");
    asked[0].answer({ status: "spoiler_warning" });
    await settled();
    showAnswer(1);
    expect(asked[1].request.allow_spoilers).toBe(true);
    resetThread({ client });
    // Turn 1 again, and it is another question.
    say("Who was Tiago?");
    expect(asked[2].request).toEqual({ question: "Who was Tiago?", lang: "en", allow_spoilers: false, history: [] });
  });

  it("gives up the answer that was on its way: it cannot land in the new conversation", async () => {
    const { client, asked } = byHand();
    resetThread({ client });
    say("From before the reset");
    resetThread({ client });
    expect(vi.getTimerCount()).toBe(0);
    // The new conversation's first turn has the same number as the old one's.
    say("From after the reset");
    expect(readThread().turns).toEqual([{ id: 1, question: "From after the reset", state: "writing" }]);
    asked[0].answer(answered());
    await settled();
    expect(states()).toEqual(["writing"]);
    asked[1].answer({ status: "resting" });
    await settled();
    expect(states()).toEqual(["resting"]);
  });
});

describe("the browser's storage (behavior 31)", () => {
  it("is never written to, and never read: not by a question, an answer, a warning, a failure or a reset", async () => {
    localStorage.clear();
    sessionStorage.clear();
    const storage = (["setItem", "getItem", "removeItem", "clear", "key"] as const).map((method) => vi.spyOn(Storage.prototype, method));
    const cookie = vi.spyOn(document, "cookie", "set");
    const database = { open: vi.fn(), deleteDatabase: vi.fn(), databases: vi.fn() };
    vi.stubGlobal("indexedDB", database);

    // The whole of it, on the stand-in: an answer, a warning agreed to, a warning declined, a failure tried again, a message too long, a time limit.
    resetThread({ client: createStandIn({ delayMs: 0 }) });
    say("Who was Capitan Tiago?");
    await settled();
    say("A spoiler, please");
    await settled();
    showAnswer(2);
    await settled();
    say("Another spoiler");
    await settled();
    skipAnswer(3);
    say("An error, please");
    await settled();
    retry(4);
    await settled();
    say("x".repeat(501));
    setDraft("half typed");
    expect(states()).toEqual(["answered", "answered", "skipped", "answered"]);
    resetThread({ client: byHand().client });
    say("One that never arrives");
    await vi.advanceTimersByTimeAsync(REPLY_TIMEOUT_MS);
    expect(states()).toEqual(["failed"]);
    resetThread();

    for (const spy of storage) expect(spy).not.toHaveBeenCalled();
    expect(cookie).not.toHaveBeenCalled();
    for (const method of Object.values(database)) expect(method).not.toHaveBeenCalled();
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
    expect(document.cookie).toBe("");

    // The spies do see a write when there is one, so their silence above means something.
    localStorage.setItem("probe", "1");
    sessionStorage.setItem("probe", "1");
    document.cookie = "probe=1";
    expect(storage[0]).toHaveBeenCalledTimes(2);
    expect(cookie).toHaveBeenCalledTimes(1);
    localStorage.clear();
    sessionStorage.clear();
    document.cookie = "probe=; expires=Thu, 01 Jan 1970 00:00:00 GMT";
  });

  it("holds nothing after a reload: the conversation lives only in the page's memory", async () => {
    const { client, asked } = byHand();
    resetThread({ client });
    say("Who was Tiago?");
    asked[0].answer(answered());
    await settled();
    setDraft("half typed");
    expect(readThread().turns).toHaveLength(1);
    // A reload runs the module again from nothing, which is what resetModules does here.
    vi.resetModules();
    const reloaded = await import("./thread");
    expect(reloaded.readThread()).toEqual({ turns: [], draft: "", waiting: false, sample: true });
  });
});

describe("with no client given", () => {
  it("answers from the stand-in: its sample, after its short wait, with its one checked quote", async () => {
    resetThread();
    expect(readThread().sample).toBe(true);
    say("Who was Capitan Tiago?");
    await vi.advanceTimersByTimeAsync(STAND_IN_DELAY_MS - 1);
    expect(states()).toEqual(["writing"]);
    await vi.advanceTimersByTimeAsync(1);
    const turn = readThread().turns[0];
    if (turn.state !== "answered") throw new Error(`expected an answer, got ${turn.state}`);
    expect(turn.answer.text).toBe(`${en.talkSampleLead} ${SAMPLE_QUOTE}. ${en.talkSampleTail}`);
    expect(turn.answer.quotes).toEqual([{ text: SAMPLE_QUOTE, passage_id: SAMPLE_PASSAGE_ID, language: "es", source: en.talkSampleSource }]);
  });

  it("starts a new visit with each reset, so one test's questions do not use up another's", async () => {
    for (let visit = 0; visit < 2; visit += 1) {
      resetThread();
      for (let i = 0; i < 10; i += 1) {
        say(`Question ${i + 1}`);
        await vi.advanceTimersByTimeAsync(STAND_IN_DELAY_MS);
      }
      expect(states()).toEqual(Array(10).fill("answered"));
    }
    say("The eleventh of the second visit");
    await vi.advanceTimersByTimeAsync(STAND_IN_DELAY_MS);
    expect(states()[10]).toBe("resting");
  });
});
