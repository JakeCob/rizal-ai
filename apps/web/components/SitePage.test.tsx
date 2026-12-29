/**
 * Behaviors (plan 023): the chat's round button in the frame every page of the menu shares.
 * - 1: with the chat off the frame is what it was: the bar, the page, the foot menu, and nothing else
 * - 5: with the chat on, one round button, after the page's content and before the foot menu, so a
 *   keyboard reaches it there; the strip it rests in is the last thing before the menu
 * - 7: a page can leave it out (the Talk page does: the chat is in the page there)
 */
import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TALK_KEY, resetTalk } from "@/lib/talk/switch";
import { SitePage } from "./SitePage";
import { TalkHost } from "./talk/TalkHost";

vi.mock("next/navigation", () => ({ usePathname: () => "/works" }));
vi.mock("@/lib/audio/player", () => ({ stop: () => undefined }));

/** The chat on. The host around the page then fetches the window, and the page shows its button once that has arrived. */
function chatOn() {
  localStorage.setItem(TALK_KEY, "on");
  resetTalk();
}

const after = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

beforeEach(() => {
  localStorage.clear();
  resetTalk();
});
afterEach(() => {
  localStorage.clear();
  act(() => resetTalk());
});

describe("the frame's place for the chat's button", () => {
  it("is nothing with the chat off: the bar, the page and the foot menu, as before", async () => {
    const { container } = render(
      <TalkHost>
        <SitePage>
          <p>the page</p>
        </SitePage>
      </TalkHost>,
    );
    await act(async () => {
      await new Promise((done) => setTimeout(done, 20));
    });
    const root = container.firstElementChild!;
    expect([...root.children].map((el) => el.tagName)).toEqual(["HEADER", "MAIN", "FOOTER"]);
    expect(document.querySelector("[data-talk], #talk-button")).toBeNull();
    expect(screen.getByRole("contentinfo")).toHaveClass("mt-auto", "border-t");
  });

  it("has one round button with the chat on, after the page's content and before the foot menu", async () => {
    chatOn();
    const { container } = render(
      <TalkHost>
        <SitePage>
          <a href="/life">the last link of the page</a>
        </SitePage>
      </TalkHost>,
    );
    const button = await screen.findByRole("button", { name: "Talk to Rizal" });
    expect(document.querySelectorAll("#talk-button")).toHaveLength(1);
    const main = screen.getByRole("main");
    const foot = screen.getByRole("contentinfo");
    expect(main).not.toContainElement(button);
    expect(foot).not.toContainElement(button);
    expect(after(screen.getByRole("link", { name: "the last link of the page" }), button)).toBe(true);
    expect(after(button, screen.getByRole("navigation", { name: "Site menu" }))).toBe(true);
    // The frame's column, in order: the bar, the page, the strip, the holder with the button, the foot menu.
    const root = container.firstElementChild!;
    expect([...root.children].map((el) => el.getAttribute("data-talk") ?? el.tagName)).toEqual(["HEADER", "MAIN", "strip", "holder", "FOOTER"]);
  });

  it("leaves the button out when the page asks", async () => {
    chatOn();
    const { container } = render(
      <TalkHost>
        <SitePage talk={false}>
          <p>the page</p>
        </SitePage>
      </TalkHost>,
    );
    await act(async () => {
      await import("./talk/TalkButton");
      await new Promise((done) => setTimeout(done, 20));
    });
    expect(screen.queryByRole("button", { name: "Talk to Rizal" })).toBeNull();
    expect([...container.firstElementChild!.children].map((el) => el.tagName)).toEqual(["HEADER", "MAIN", "FOOTER"]);
    // talk is the frame's own word, not an attribute of the page's root.
    expect(container.firstElementChild).not.toHaveAttribute("talk");
  });
});
