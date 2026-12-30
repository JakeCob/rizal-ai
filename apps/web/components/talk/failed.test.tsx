/**
 * Behavior 4 (plan 023): a file of the chat that fails to load, or a part of it that breaks, leaves
 * the page whole and usable, with no chat button.
 * - the window's file fails: the page's other content is all there, and the button is never
 *   offered, since nothing would hear a press on it. Nothing is thrown for it: a file that
 *   fails is not an error to React (part.ts says what that cost in the browser)
 * - a part that breaks while it draws is caught, and what stands beside it stays
 * (The button's own file failing is in failed-button.test.tsx: a failed file stays failed for the
 * life of the page, so each case needs a page of its own.)
 */
import { act, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TALK_KEY, resetTalk } from "@/lib/talk/switch";
import { TalkBoundary } from "./TalkBoundary";
import { TalkHost } from "./TalkHost";
import { TalkSpot } from "./TalkSpot";

const asked = vi.hoisted(() => [] as string[]);
vi.mock("./TalkButton", async (original) => {
  asked.push("button");
  return original();
});
vi.mock("./TalkWindow", () => {
  asked.push("window");
  throw new Error("the window's file did not load");
});

let logged: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  // React reports on the console what a boundary caught; the tests keep it quiet and count it.
  logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
  localStorage.setItem(TALK_KEY, "on");
  resetTalk();
});
afterEach(() => {
  localStorage.clear();
  act(() => resetTalk());
  vi.restoreAllMocks();
});

describe("a part of the chat that fails", () => {
  it("the window's file: the page is whole and no button is offered", async () => {
    const { container } = render(
      <TalkHost>
        <main>
          <p>the page</p>
          <TalkSpot />
          <a href="/life">a link of the page</a>
        </main>
      </TalkHost>,
    );
    await waitFor(() => expect(asked).toEqual(expect.arrayContaining(["button", "window"])));
    // Time for the button's file to arrive and for the window's to have failed.
    await act(async () => {
      await import("./TalkButton");
      await new Promise((done) => setTimeout(done, 20));
    });
    expect(logged).not.toHaveBeenCalled();
    expect(container.innerHTML).toBe('<main><p>the page</p><a href="/life">a link of the page</a></main>');
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByRole("link", { name: "a link of the page" })).toBeInTheDocument();
  });

  it("a part that breaks while it draws is caught, and what stands beside it stays", () => {
    function Broken(): React.ReactNode {
      throw new Error("broke while drawing");
    }
    const { container } = render(
      <main>
        <p>the page</p>
        <TalkBoundary>
          <Broken />
        </TalkBoundary>
      </main>,
    );
    expect(container.innerHTML).toBe("<main><p>the page</p></main>");
    expect(logged).toHaveBeenCalled();
  });
});
