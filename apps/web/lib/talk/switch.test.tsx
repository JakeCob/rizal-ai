/**
 * Behaviors (plan 023, the switch; plan 027, D53: the chat is shown to every visitor):
 * - 1: on in a browser that never opened a link with talk in it, and nothing is stored for that;
 *   still off in what the server sends, so the server's page and the first drawing agree
 * - 2: an address with talk=off hides the chat on this device, also among other parameters, and
 *   that is kept after a reload; talk=on brings it back; any other value changes nothing
 * - 3: a browser that refuses storage has it hidden until the page is reloaded, and nothing breaks
 * - 4: a build made with NEXT_PUBLIC_TALK=off is the hidden build of plan 023: off for a visitor,
 *   on only through the test link, talk=on
 * - 34: every page loads this file, so it holds the switch and nothing else: it imports nothing
 *   but React, and what the button and the window tell each other is in components/talk/marks.ts
 * - the reset reads the address and the storage again, so one test cannot leak into the next
 */
import { act, render, renderHook, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as theSwitch from "./switch";
import { TALK_KEY, resetTalk, useTalkOn } from "./switch";

/** Open an address the way a page load does: the address first, then a store that has read nothing yet. */
function load(address: string) {
  window.history.replaceState(null, "", address);
  resetTalk();
}

function Probe() {
  return <p>{useTalkOn() ? "on" : "off"}</p>;
}

beforeEach(() => {
  localStorage.clear();
  load("/");
});
afterEach(() => {
  vi.unstubAllGlobals();
  load("/");
});

describe("the switch", () => {
  it("is on in a browser that never opened a link with talk in it, and stores nothing", () => {
    expect(renderHook(() => useTalkOn()).result.current).toBe(true);
    expect(localStorage.getItem(TALK_KEY)).toBeNull();
  });

  it("is turned off by talk=off in the address, and remembers it", () => {
    load("/works?talk=off");
    expect(renderHook(() => useTalkOn()).result.current).toBe(false);
    expect(localStorage.getItem(TALK_KEY)).toBe("off");
  });

  it("reads talk=off among the parameters a chat app adds to a link", () => {
    load("/?fbclid=IwAR0abc&talk=off&utm_source=messenger#works");
    expect(renderHook(() => useTalkOn()).result.current).toBe(false);
  });

  it("stays off after a reload, and on a page reached without the parameter", () => {
    load("/works?talk=off");
    renderHook(() => useTalkOn());
    load("/life");
    expect(renderHook(() => useTalkOn()).result.current).toBe(false);
  });

  it("is brought back by talk=on, which is remembered too", () => {
    localStorage.setItem(TALK_KEY, "off");
    load("/quiz?talk=on");
    expect(renderHook(() => useTalkOn()).result.current).toBe(true);
    expect(localStorage.getItem(TALK_KEY)).toBe("on");
    load("/quiz");
    expect(renderHook(() => useTalkOn()).result.current).toBe(true);
  });

  it("ignores any other value, in the address and in storage", () => {
    load("/?talk=no");
    expect(renderHook(() => useTalkOn()).result.current).toBe(true);
    localStorage.setItem(TALK_KEY, "0");
    load("/?talk=");
    expect(renderHook(() => useTalkOn()).result.current).toBe(true);
    localStorage.setItem(TALK_KEY, "off");
    load("/?talk=maybe&x=1");
    expect(renderHook(() => useTalkOn()).result.current).toBe(false);
  });

  it("reads the address once: a change without a page load is not seen", () => {
    load("/works?talk=off");
    const { result, rerender } = renderHook(() => useTalkOn());
    window.history.replaceState(null, "", "/works?talk=on");
    rerender();
    expect(result.current).toBe(false);
    expect(localStorage.getItem(TALK_KEY)).toBe("off");
  });

  it("is hidden until the reload in a browser that refuses storage, and nothing breaks", () => {
    const boom = () => {
      throw new Error("blocked");
    };
    vi.stubGlobal("localStorage", { getItem: boom, setItem: boom, removeItem: boom });
    load("/works?talk=off");
    expect(renderHook(() => useTalkOn()).result.current).toBe(false);
    load("/works");
    expect(renderHook(() => useTalkOn()).result.current).toBe(true);
    load("/works?talk=on");
    expect(renderHook(() => useTalkOn()).result.current).toBe(true);
  });

  it("is off in what the server sends, whatever the browser holds", () => {
    localStorage.setItem(TALK_KEY, "on");
    load("/works?talk=on");
    expect(renderToString(<Probe />)).toBe("<p>off</p>");
  });

  it("is read again after the reset, by a page that is already drawn", () => {
    render(<Probe />);
    expect(screen.getByText("on")).toBeInTheDocument();
    act(() => load("/works?talk=off"));
    expect(screen.getByText("off")).toBeInTheDocument();
    localStorage.clear();
    act(() => load("/works"));
    expect(screen.getByText("on")).toBeInTheDocument();
  });

  it("holds the switch and nothing else", () => {
    expect(Object.keys(theSwitch).sort()).toEqual(["TALK_KEY", "resetTalk", "useTalkOn"]);
  });
});

describe("a build made with NEXT_PUBLIC_TALK=off (the hidden build of plan 023)", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_TALK", "off");
    load("/");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("is off in a browser that never opened the test link", () => {
    expect(renderHook(() => useTalkOn()).result.current).toBe(false);
    expect(localStorage.getItem(TALK_KEY)).toBeNull();
  });

  it("is turned on by the test link, talk=on, and stays on from page to page", () => {
    load("/works?talk=on");
    expect(renderHook(() => useTalkOn()).result.current).toBe(true);
    load("/life");
    expect(renderHook(() => useTalkOn()).result.current).toBe(true);
  });

  it("is turned off again by talk=off", () => {
    localStorage.setItem(TALK_KEY, "on");
    load("/quiz?talk=off");
    expect(renderHook(() => useTalkOn()).result.current).toBe(false);
    load("/quiz");
    expect(renderHook(() => useTalkOn()).result.current).toBe(false);
  });

  it("is off in a browser that refuses storage, but for the page the test link opened", () => {
    const boom = () => {
      throw new Error("blocked");
    };
    vi.stubGlobal("localStorage", { getItem: boom, setItem: boom, removeItem: boom });
    load("/works");
    expect(renderHook(() => useTalkOn()).result.current).toBe(false);
    load("/works?talk=on");
    expect(renderHook(() => useTalkOn()).result.current).toBe(true);
  });

  it("is on for any other value of the setting: only the word off hides the chat", () => {
    vi.stubEnv("NEXT_PUBLIC_TALK", "no");
    load("/");
    expect(renderHook(() => useTalkOn()).result.current).toBe(true);
  });
});
