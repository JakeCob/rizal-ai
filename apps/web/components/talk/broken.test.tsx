/**
 * Behavior 4 (plan 023): a part of the chat that breaks while React draws it leaves the page whole.
 * - the round button breaks: the page's own content is all there, with no button and no strip
 * - the window breaks: the page is whole, and the button is never drawn, since nothing would hear it
 * The boundary that catches the break is inside the button's file and inside the window's file, not
 * around them at the root of the app: the root's code is what every page downloads with the chat
 * off (behavior 34). These tests are what says each file still has its own.
 */
import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetMarks, setTalkReady, useTalkPlaces, useTalkReady } from "./marks";
import TalkButton from "./TalkButton";
import TalkWindow from "./TalkWindow";

function Marks() {
  const ready = useTalkReady();
  const places = useTalkPlaces();
  return <p>{`${ready ? "ready" : "not ready"}, ${places.size} in the page`}</p>;
}

let logged: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  // React reports on the console what a boundary caught; the tests keep it quiet and count it.
  logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
  // Both parts ask the browser how large the screen is. A browser that throws there breaks each of them.
  vi.stubGlobal("matchMedia", () => {
    throw new Error("broke while drawing");
  });
});
afterEach(() => {
  act(() => resetMarks());
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("a part of the chat that breaks while it draws", () => {
  it("the round button: the page is whole, with no button and no strip", () => {
    setTalkReady(true);
    const { container } = render(
      <>
        <main>
          <p>the page</p>
          <TalkButton />
          <a href="/life">a link of the page</a>
        </main>
        <Marks />
      </>,
    );
    expect(container.querySelector("main")!.innerHTML).toBe('<p>the page</p><a href="/life">a link of the page</a>');
    expect(screen.queryByRole("button")).toBeNull();
    expect(document.querySelector("[data-talk]")).toBeNull();
    // A button that broke is no place for the window to be open over.
    expect(screen.getByText("ready, 0 in the page")).toBeInTheDocument();
    expect(logged).toHaveBeenCalled();
  });

  it("the window: the page is whole, and no button is drawn", () => {
    const { container } = render(
      <>
        <main>
          <p>the page</p>
          <a href="/life">a link of the page</a>
        </main>
        <Marks />
        <TalkWindow />
      </>,
    );
    expect(container.querySelector("main")!.innerHTML).toBe('<p>the page</p><a href="/life">a link of the page</a>');
    expect(screen.queryByRole("dialog")).toBeNull();
    // It never said it was ready, so no page draws a button for it.
    expect(screen.getByText("not ready, 0 in the page")).toBeInTheDocument();
    expect(logged).toHaveBeenCalled();
  });
});
