/**
 * Behaviors (plan 028): the coin flips when the round button is pressed.
 * - the flip is one turn of the coin about its upright axis: edge on at the middle, and back to
 *   the same face, never mirrored; 360ms
 * - flipCoin answers a promise that settles when the flip has ended, so the window can open after
 *   it; it also settles if the animation is cancelled or never reports its end
 * - it answers null, and animates nothing, when there is nothing to wait for: no coin in the page,
 *   a browser without the animation API, or a reader who asked for reduced motion
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FLIP_MS, flipCoin } from "./flip";

type Ending = { resolve: () => void; reject: (why: unknown) => void };

/** A coin in a button, as TalkButton draws them, with an animate() that records its call and ends when told. */
function coinInPage(animate = true) {
  document.body.innerHTML = '<button id="talk-button"><span data-piso=""></span></button>';
  const coin = document.querySelector<HTMLElement>("[data-piso]")!;
  const calls: { frames: Keyframe[]; options: KeyframeAnimationOptions }[] = [];
  const ending: Ending = { resolve: () => undefined, reject: () => undefined };
  if (animate) {
    coin.animate = ((frames: Keyframe[], options: KeyframeAnimationOptions) => {
      calls.push({ frames, options });
      const finished = new Promise<void>((resolve, reject) => Object.assign(ending, { resolve, reject }));
      return { finished } as unknown as Animation;
    }) as typeof coin.animate;
  }
  return { coin, calls, ending };
}

function stubMotion(reduced: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: reduced && query.includes("prefers-reduced-motion"), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
}

beforeEach(() => stubMotion(false));
afterEach(() => {
  document.body.innerHTML = "";
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the coin's flip", () => {
  it("turns the coin once about its upright axis, edge on at the middle, back to the same face", () => {
    const { calls } = coinInPage();
    expect(flipCoin()).toBeInstanceOf(Promise);
    expect(calls).toHaveLength(1);
    expect(calls[0].options).toMatchObject({ duration: FLIP_MS });
    expect(FLIP_MS).toBe(360);
    const turns = calls[0].frames.map((frame) => /rotateY\((-?\d+)deg\)/.exec(String(frame.transform))![1]);
    // To the edge, then from the other edge back: the face is never seen from behind, so it is never mirrored.
    expect(turns).toEqual(["0", "90", "-90", "0"]);
    expect(calls[0].frames.map((frame) => frame.offset)).toEqual([undefined, 0.5, 0.5, undefined]);
    for (const frame of calls[0].frames) expect(String(frame.transform)).toMatch(/^perspective\(/);
  });

  it("settles when the flip has ended", async () => {
    const { ending } = coinInPage();
    let done = false;
    void flipCoin()!.then(() => (done = true));
    await Promise.resolve();
    expect(done).toBe(false);
    ending.resolve();
    await vi.waitFor(() => expect(done).toBe(true));
  });

  it("settles too when the animation is cancelled, as when the button leaves the page", async () => {
    const { ending } = coinInPage();
    let done = false;
    void flipCoin()!.then(() => (done = true));
    ending.reject(new DOMException("cancelled", "AbortError"));
    await vi.waitFor(() => expect(done).toBe(true));
  });

  it("settles by itself a little after the flip's length if the animation never reports its end", async () => {
    vi.useFakeTimers();
    coinInPage();
    let done = false;
    void flipCoin()!.then(() => (done = true));
    await vi.advanceTimersByTimeAsync(FLIP_MS);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(200);
    expect(done).toBe(true);
  });

  it("answers null and animates nothing for a reader who asked for reduced motion", () => {
    stubMotion(true);
    const { calls } = coinInPage();
    expect(flipCoin()).toBeNull();
    expect(calls).toHaveLength(0);
  });

  it("answers null in a browser without the animation API, and with no coin in the page", () => {
    coinInPage(false);
    expect(flipCoin()).toBeNull();
    document.body.innerHTML = "";
    expect(flipCoin()).toBeNull();
  });
});
