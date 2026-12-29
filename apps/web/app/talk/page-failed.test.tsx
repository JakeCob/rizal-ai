/**
 * Behaviors 4 and 20 (plan 023): the Talk page when its chat's file does not arrive.
 * The page says "Coming later", as it does with the chat off, and nothing is thrown.
 * (A failed file stays failed for the life of the page, so this case has a file of its own.)
 */
import { act, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TalkHost } from "@/components/talk/TalkHost";
import { TALK_KEY, resetTalk } from "@/lib/talk/switch";
import TalkPage from "./page";

vi.mock("@/lib/audio/player", () => ({ play: vi.fn(), stop: vi.fn(), playing: () => null, subscribe: () => () => undefined }));
vi.mock("next/navigation", () => ({ usePathname: () => "/talk" }));
const asked = vi.hoisted(() => [] as string[]);
vi.mock("@/components/talk/TalkPageChat", () => {
  asked.push("page chat");
  throw new Error("the chat's file did not load");
});

beforeEach(() => {
  localStorage.setItem(TALK_KEY, "on");
  resetTalk();
});
afterEach(() => {
  localStorage.clear();
  act(() => resetTalk());
  vi.restoreAllMocks();
});

describe("the Talk page when the chat's file fails to load", () => {
  it("says Coming later and is whole, and nothing is thrown", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    render(
      <TalkHost>
        <TalkPage />
      </TalkHost>,
    );
    await waitFor(() => expect(asked).toEqual(["page chat"]));
    await act(async () => {
      await new Promise((done) => setTimeout(done, 20));
    });
    expect(logged).not.toHaveBeenCalled();
    expect(screen.getByText("Coming later")).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.queryByRole("log")).toBeNull();
    expect(screen.getByRole("navigation", { name: "Site menu" })).toBeInTheDocument();
  });
});
