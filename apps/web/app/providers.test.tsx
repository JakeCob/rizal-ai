/**
 * Behaviors (plan 023): the chat window's one place in the app, at the root, after the page.
 * - 1: with the chat off the root holds the page and nothing else
 * - 16, 18: with the chat on, the window is mounted there once, after the page, where it outlives
 *   any page and where the keyboard reaches it after the page's foot menu
 */
import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useTalkReady } from "@/components/talk/marks";
import { TALK_KEY, resetTalk } from "@/lib/talk/switch";
import { Providers } from "./providers";

function Ready() {
  return <p>{useTalkReady() ? "a window is mounted" : "no window"}</p>;
}

beforeEach(() => {
  localStorage.clear();
  resetTalk();
});
afterEach(() => {
  localStorage.clear();
  act(() => resetTalk());
});

describe("the root of the app", () => {
  it("holds the page and nothing else with the chat off", async () => {
    const { container } = render(
      <Providers>
        <Ready />
      </Providers>,
    );
    await act(async () => {
      await new Promise((done) => setTimeout(done, 20));
    });
    expect(container.innerHTML).toBe("<p>no window</p>");
  });

  it("mounts the chat window with the chat on, and keeps it when the page under it changes", async () => {
    localStorage.setItem(TALK_KEY, "on");
    resetTalk();
    const view = render(
      <Providers>
        <Ready key="one page" />
      </Providers>,
    );
    expect(await screen.findByText("a window is mounted")).toBeInTheDocument();
    view.rerender(
      <Providers>
        <Ready key="another page" />
      </Providers>,
    );
    expect(screen.getByText("a window is mounted")).toBeInTheDocument();
  });
});
