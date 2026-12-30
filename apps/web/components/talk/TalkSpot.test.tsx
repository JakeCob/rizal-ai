/**
 * Behaviors (plan 023): the round button's place in a page, and the chat's place at the root.
 * - 1: with the chat off both are nothing at all, and neither the button's file, the window's file nor
 *   the dialog library is ever asked for
 * - 5: with the chat on, there is one button, named "Talk to Piso", with the id every page's button
 *   carries, and the first press on it opens the window; a spot outside the root's host is nothing
 * - 2: the chat goes off with the switch, and nothing of it is left in the page
 * - 34: what every page loads for the chat is four small files that import nothing but React and
 *   each other, and no file of the chat imports from Next (the cost of that is in the last test)
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TALK_KEY, resetTalk } from "@/lib/talk/switch";
import { TalkHost } from "./TalkHost";
import { TalkSpot } from "./TalkSpot";

// Each factory runs when its file is first asked for, so the counts say what a page has loaded.
const asked = vi.hoisted(() => ({ button: 0, window: 0, dialog: 0 }));
vi.mock("./TalkButton", async (original) => {
  asked.button += 1;
  return original();
});
vi.mock("./TalkWindow", async (original) => {
  asked.window += 1;
  return original();
});
vi.mock("@base-ui/react/dialog", async (original) => {
  asked.dialog += 1;
  return original();
});

function turn(on: boolean) {
  // Since plan 027 the chat is on unless this device chose ?talk=off, which is kept as "off".
  localStorage.setItem(TALK_KEY, on ? "on" : "off");
  resetTalk();
}

function Page() {
  return (
    <TalkHost>
      <main>
        <p>the page</p>
        <TalkSpot />
      </main>
    </TalkHost>
  );
}

/** A file of the app as text, and what it imports, by the names after "from". */
const source = (file: string) => readFileSync(path.resolve(__dirname, file), "utf8");
const imports = (file: string) => [...source(file).matchAll(/^import\s[^;]*?from\s+"([^"]+)";/gm)].map((found) => found[1]);

beforeEach(() => turn(false));
afterEach(() => {
  act(() => turn(false));
  vi.unstubAllGlobals();
});

// This test is first on purpose: nothing before it may have loaded a file of the chat.
describe("with the chat off", () => {
  it("the page holds nothing of the chat and has asked for none of its files", async () => {
    const { container } = render(<Page />);
    await act(async () => {
      await new Promise((done) => setTimeout(done, 20));
    });
    expect(container.innerHTML).toBe("<main><p>the page</p></main>");
    expect(document.querySelector("[data-talk], #talk-button, [role=dialog]")).toBeNull();
    expect(asked).toEqual({ button: 0, window: 0, dialog: 0 });
  });
});

describe("with the chat on", () => {
  it("asks for the button and for the window at once, not at the first press", async () => {
    turn(true);
    render(<TalkHost />);
    await waitFor(() => expect(asked).toMatchObject({ button: 1, window: 1 }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("a spot outside the root's host is nothing, on or off", async () => {
    turn(true);
    const { container } = render(
      <main>
        <p>the page</p>
        <TalkSpot />
      </main>,
    );
    await act(async () => {
      await new Promise((done) => setTimeout(done, 20));
    });
    expect(container.innerHTML).toBe("<main><p>the page</p></main>");
  });

  it("offers one button, with the id every page's button carries, and its first press opens the window", async () => {
    turn(true);
    const user = userEvent.setup();
    render(<Page />);
    const button = await screen.findByRole("button", { name: "Talk to Piso" });
    expect(screen.getAllByRole("button")).toEqual([button]);
    expect(button).toHaveAttribute("id", "talk-button");
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("dialog")).toBeNull();
    await user.click(button);
    expect(await screen.findByRole("dialog", { name: "Talk to Piso" })).toBeInTheDocument();
  });

  it("goes off with the switch, and leaves nothing in the page", async () => {
    turn(true);
    const { container } = render(<Page />);
    expect(await screen.findByRole("button", { name: "Talk to Piso" })).toBeInTheDocument();
    act(() => turn(false));
    expect(container.innerHTML).toBe("<main><p>the page</p></main>");
    expect(document.querySelector("[data-talk], #talk-button, [role=dialog]")).toBeNull();
  });
});

describe("what every page pays for the chat", () => {
  it("a page's own part, TalkSpot.tsx, imports nothing but React", () => {
    expect(imports("TalkSpot.tsx")).toEqual(["react"]);
  });

  it("the parts at the root import nothing but React and each other, and fetch the rest on demand", () => {
    expect(imports("TalkHost.tsx").sort()).toEqual(["./TalkSpot", "./part", "@/lib/talk/switch"].sort());
    expect(imports("../../lib/talk/switch.ts")).toEqual(["react"]);
    expect(imports("part.ts")).toEqual(["react"]);
    // The button and the window are named only inside import( ), which is what makes them files of their own.
    expect(source("TalkHost.tsx").match(/import\("\.\/Talk(Button|Window)"\)/g)).toEqual(['import("./TalkButton")', 'import("./TalkWindow")']);
  });

  // Measured on production builds (plan 023, behavior 34): one use of next/navigation at the root of the app,
  // or in a file the root fetches on demand, made the bundler cut Next's own start-up code into other files,
  // and every page of the site downloaded about 0.7 kB more with the chat off. A page's own components may
  // use it, as the menu does; the chat's files may not. What the window needs to know of the page it learns
  // from the button's places (marks.ts).
  it("no file of the chat imports from Next", () => {
    const here = path.resolve(__dirname);
    const files = [...readdirSync(here).map((name) => path.join(here, name)), path.resolve(here, "../../lib/talk/switch.ts")].filter(
      (file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file),
    );
    expect(files.length).toBeGreaterThan(8);
    const fromNext = files.filter((file) => /from\s+"next(\/|")|import\("next(\/|")/.test(readFileSync(file, "utf8")));
    expect(fromNext.map((file) => path.basename(file))).toEqual([]);
  });
});
