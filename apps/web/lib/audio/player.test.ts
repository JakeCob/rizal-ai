/**
 * Behaviors (plan 015, 31 to 34): one audio element for the whole app.
 * - every clip plays on the same element, made on the first tap and never at
 *   import (Next.js also runs the module on the server, which has no Audio)
 * - tapping another line pauses, then sets the new clip, then plays
 * - tapping the same line again rewinds it without loading it again
 * - an impatient tap while a clip is still loading loads nothing twice,
 *   leaves no rejected promise unhandled, and the last line tapped is the one
 *   remembered
 * - after the element reports an error, the next tap loads the clip again
 * - a refused play, an old browser, a missing Audio and a broken element
 *   never throw, and the next tap works
 * - stop pauses and keeps the clip for the next tap, and is safe before
 *   anything was played
 * - the player says which clip is playing, and tells whoever subscribed when
 *   that changes: a tap, a stop, the clip's own end, or a clip that fails
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const A = "https://api.test/audio/aaaaaaaaaaaaaaaa.mp3";
const B = "https://api.test/audio/bbbbbbbbbbbbbbbb.mp3";

type Pending = { resolve: () => void; reject: (reason: unknown) => void };

/** Every element made, so a test can count them and reach the one in use. */
let made: FakeAudio[] = [];
/** False for an old browser, whose play() returns nothing. */
let promises = true;

/**
 * A stand-in for the browser's Audio that behaves like one where the player
 * depends on it: play() returns a promise that stays pending until the test
 * settles it, and pause() or a new src rejects that promise with AbortError,
 * which is what a browser does to a clip it interrupts before it has started.
 */
class FakeAudio {
  /** pause, play and each src assignment, in the order they happened. */
  calls: string[] = [];
  /** Every url assigned to src: each one is a download. */
  loads: string[] = [];
  currentTime = 0;
  /** Set by a test, as a browser sets it when a clip cannot be fetched or decoded. */
  error: { code: number } | null = null;
  /** Set by a test: every call on the element throws. */
  broken = false;
  private url = "";
  private pending: Pending[] = [];
  private listeners = new Map<string, (() => void)[]>();

  constructor() {
    made.push(this);
  }

  get src(): string {
    return this.url;
  }

  set src(value: string) {
    this.check();
    this.calls.push(`src=${value}`);
    this.loads.push(value);
    this.url = value;
    // Loading a clip clears the old error and starts from the beginning.
    this.error = null;
    this.currentTime = 0;
    this.interrupt();
  }

  play(): Promise<void> | undefined {
    this.check();
    this.calls.push("play");
    if (!promises) return undefined;
    return new Promise<void>((resolve, reject) => this.pending.push({ resolve, reject }));
  }

  pause(): void {
    this.check();
    this.calls.push("pause");
    this.interrupt();
  }

  addEventListener(type: string, listener: () => void): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
  }

  /** Test control: the element fires an event, as a browser does when a clip ends ("ended") or cannot be loaded ("error"). */
  emit(type: "ended" | "error"): void {
    for (const listener of this.listeners.get(type) ?? []) listener();
  }

  /** Test control: the clip has loaded and starts to play. */
  starts(): void {
    for (const promise of this.take()) promise.resolve();
  }

  /** Test control: the pending play() is rejected, for example with NotAllowedError. */
  rejects(name: string): void {
    for (const promise of this.take()) promise.reject(new DOMException("rejected", name));
  }

  private interrupt(): void {
    for (const promise of this.take()) promise.reject(new DOMException("interrupted", "AbortError"));
  }

  private take(): Pending[] {
    const all = this.pending;
    this.pending = [];
    return all;
  }

  private check(): void {
    if (this.broken) throw new Error("broken element");
  }
}

/** The one element the player made. Asking for it fails the test when there is none, or a second one. */
function audio(): FakeAudio {
  expect(made, "the player should have made exactly one element").toHaveLength(1);
  return made[0];
}

/** A fresh copy of the module: it keeps its element for as long as it lives. */
const load = () => import("./player");

/** The reason of every rejected promise that nothing handled. */
const unhandled: unknown[] = [];
const onUnhandled = (reason: unknown): void => {
  unhandled.push(reason);
};

/**
 * One turn of the event loop. In a browser every tap is its own turn, so the
 * tests put one between taps: by then every promise handler has run, and Node
 * has reported any rejection that nothing handled.
 */
const turn = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  made = [];
  promises = true;
  unhandled.length = 0;
  process.on("unhandledRejection", onUnhandled);
  vi.resetModules();
  vi.stubGlobal("Audio", FakeAudio);
});

afterEach(async () => {
  await turn();
  process.off("unhandledRejection", onUnhandled);
  vi.unstubAllGlobals();
  // Every test fails on a rejection the player left unhandled, not only the ones that look for it.
  expect(unhandled, "a rejected play() promise was left unhandled").toEqual([]);
});

describe("the shared audio player", () => {
  it("uses one element for every clip, made on the first tap", async () => {
    const { play, stop } = await load();
    expect(made).toHaveLength(0);
    play(A);
    play(B);
    stop();
    play(A);
    expect(made).toHaveLength(1);
  });

  it("pauses, then sets the new clip, then plays when another line is tapped", async () => {
    const { play } = await load();
    play(A);
    audio().starts();
    await turn();
    play(B);
    expect(audio().calls).toEqual(["pause", `src=${A}`, "play", "pause", `src=${B}`, "play"]);
  });

  it("rewinds a line that is tapped again while it plays, without loading it again", async () => {
    const { play } = await load();
    play(A);
    audio().starts();
    await turn();
    audio().currentTime = 2.5;
    play(A);
    expect(audio().currentTime).toBe(0);
    expect(audio().calls).toEqual(["pause", `src=${A}`, "play", "pause", "play"]);
  });

  it("loads a clip once, however often its line is tapped before it starts", async () => {
    const { play } = await load();
    play(A);
    await turn();
    play(A); // The impatient second tap: pausing rejects the first play() with AbortError.
    await turn();
    expect(audio().loads).toEqual([A]);
    expect(unhandled).toEqual([]);
    play(A); // The AbortError was not taken for a failure, so a third tap loads nothing either.
    await turn();
    expect(audio().loads).toEqual([A]);
    expect(unhandled).toEqual([]);
  });

  it("remembers the last line tapped when the one before never started", async () => {
    const { play } = await load();
    play(A);
    await turn();
    play(B); // A was still loading: its play() is rejected with AbortError.
    await turn();
    audio().starts();
    await turn();
    audio().currentTime = 1.5;
    play(B);
    expect(audio().loads).toEqual([A, B]);
    expect(audio().currentTime).toBe(0);
  });

  it("loads the clip again after the connection dropped while it played", async () => {
    const { play } = await load();
    play(A);
    audio().starts();
    await turn();
    audio().error = { code: 2 }; // MEDIA_ERR_NETWORK. Playback had started, so no promise is rejected.
    play(A);
    expect(audio().loads).toEqual([A, A]);
    play(A); // Loading cleared the error, so this tap rewinds.
    expect(audio().loads).toEqual([A, A]);
  });

  it("loads the clip again after it could not be loaded", async () => {
    const { play } = await load();
    play(A);
    audio().error = { code: 4 }; // MEDIA_ERR_SRC_NOT_SUPPORTED: offline, a 404, or a file the browser cannot play.
    audio().rejects("NotSupportedError");
    await turn();
    play(A);
    expect(audio().loads).toEqual([A, A]);
  });

  it("swallows a refused play, and the next tap plays", async () => {
    const { play } = await load();
    play(A);
    audio().rejects("NotAllowedError");
    await turn();
    expect(unhandled).toEqual([]);
    expect(() => play(A)).not.toThrow();
    expect(audio().calls).toEqual(["pause", `src=${A}`, "play", "pause", "play"]);
  });

  it("works in an old browser whose play() returns nothing", async () => {
    promises = false;
    const { play } = await load();
    expect(() => {
      play(A);
      play(A);
    }).not.toThrow();
    // The second tap rewound: the missing promise was not taken for a failure.
    expect(audio().calls).toEqual(["pause", `src=${A}`, "play", "pause", "play"]);
  });

  it("does nothing where there is no Audio, and plays once there is one", async () => {
    // As on the server: the name is not defined at all, so even reading it throws.
    Reflect.deleteProperty(globalThis, "Audio");
    expect("Audio" in globalThis).toBe(false);
    const { play, stop } = await load();
    expect(() => play(A)).not.toThrow();
    expect(() => stop()).not.toThrow();
    vi.stubGlobal("Audio", FakeAudio);
    play(A);
    expect(made).toHaveLength(1);
    expect(audio().calls).toEqual(["pause", `src=${A}`, "play"]);
  });

  it("survives a broken element, and the next tap starts clean", async () => {
    const { play, stop } = await load();
    play(A);
    audio().broken = true;
    expect(() => play(A)).not.toThrow();
    expect(() => stop()).not.toThrow();
    audio().broken = false;
    play(A);
    // The thrown error made the player forget the clip, so this tap loads it afresh.
    expect(audio().loads).toEqual([A, A]);
  });

  it("stops safely before anything was played, and makes no element for it", async () => {
    const { stop } = await load();
    expect(() => stop()).not.toThrow();
    expect(made).toHaveLength(0);
  });

  it("stops the clip that is playing, and plays it from the start on the next tap", async () => {
    const { play, stop } = await load();
    play(A);
    audio().starts();
    await turn();
    audio().currentTime = 2.5;
    stop();
    expect(audio().calls).toEqual(["pause", `src=${A}`, "play", "pause"]);
    // Back on the same line later: stopping did not forget the clip, so nothing is loaded again.
    play(A);
    expect(audio().loads).toEqual([A]);
    expect(audio().currentTime).toBe(0);
  });

  it("says which clip is playing, and nothing before the first tap or after a stop", async () => {
    const { play, stop, playing } = await load();
    expect(playing()).toBeNull();
    play(A);
    expect(playing()).toBe(A);
    play(B);
    expect(playing()).toBe(B);
    stop();
    expect(playing()).toBeNull();
  });

  it("tells a subscriber each time the playing clip changes, until it unsubscribes", async () => {
    const { play, stop, playing, subscribe } = await load();
    const seen: (string | null)[] = [];
    const unsubscribe = subscribe(() => seen.push(playing()));
    play(A);
    play(B);
    stop();
    stop(); // Nothing was playing: nothing changed, so nothing is told.
    expect(seen).toEqual([A, B, null]);
    unsubscribe();
    play(A);
    expect(seen).toEqual([A, B, null]);
  });

  it("is playing nothing once the clip ends by itself", async () => {
    const { play, playing, subscribe } = await load();
    const told = vi.fn();
    subscribe(told);
    play(A);
    audio().starts();
    await turn();
    told.mockClear();
    audio().emit("ended");
    expect(playing()).toBeNull();
    expect(told).toHaveBeenCalledTimes(1);
  });

  it("is playing nothing once the clip fails to load", async () => {
    const { play, playing } = await load();
    play(A);
    audio().error = { code: 4 };
    audio().emit("error");
    audio().rejects("NotSupportedError");
    await turn();
    expect(playing()).toBeNull();
  });

  it("is playing nothing once the browser refuses to play", async () => {
    const { play, playing } = await load();
    play(A);
    audio().rejects("NotAllowedError");
    await turn();
    expect(playing()).toBeNull();
  });

  it("keeps the second clip as the playing one when its tap interrupted the first", async () => {
    const { play, playing } = await load();
    play(A);
    await turn();
    play(B); // A's play() is rejected with AbortError: an interruption, not a failure.
    await turn();
    expect(playing()).toBe(B);
    play(B); // The same clip, tapped again before it started: still the playing one.
    await turn();
    expect(playing()).toBe(B);
  });

  it("is playing nothing where there is no Audio", async () => {
    Reflect.deleteProperty(globalThis, "Audio");
    const { play, playing } = await load();
    play(A);
    expect(playing()).toBeNull();
  });
});
