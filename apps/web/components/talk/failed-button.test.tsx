/**
 * Behavior 4 (plan 023), the other file: the round button's file fails to load while the window's
 * arrives. The page is whole and usable, with no button and no empty strip where it would rest,
 * and nothing is thrown for it.
 */
import { act, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TALK_KEY, resetTalk } from "@/lib/talk/switch";
import { useTalkReady } from "./marks";
import { TalkHost } from "./TalkHost";
import { TalkSpot } from "./TalkSpot";

const asked = vi.hoisted(() => [] as string[]);
vi.mock("./TalkButton", () => {
  asked.push("button");
  throw new Error("the button's file did not load");
});

function Ready() {
  return <p>{useTalkReady() ? "the window is ready" : "no window yet"}</p>;
}

let logged: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
  localStorage.setItem(TALK_KEY, "on");
  resetTalk();
});
afterEach(() => {
  localStorage.clear();
  act(() => resetTalk());
  vi.restoreAllMocks();
});

describe("the round button's file fails", () => {
  it("the page is whole, with no button and no strip", async () => {
    const { container } = render(
      <TalkHost>
        <main>
          <p>the page</p>
          <TalkSpot />
          <a href="/life">a link of the page</a>
        </main>
        <Ready />
      </TalkHost>,
    );
    expect(await screen.findByText("the window is ready")).toBeInTheDocument();
    await waitFor(() => expect(asked).toEqual(["button"]));
    await act(async () => {
      await new Promise((done) => setTimeout(done, 20));
    });
    expect(logged).not.toHaveBeenCalled();
    expect(container.querySelector("main")!.innerHTML).toBe('<p>the page</p><a href="/life">a link of the page</a>');
    expect(screen.queryByRole("button")).toBeNull();
    expect(document.querySelector("[data-talk]")).toBeNull();
    expect(screen.getByRole("link", { name: "a link of the page" })).toBeInTheDocument();
  });
});
