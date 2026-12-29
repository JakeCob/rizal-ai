/**
 * Behaviors (plan 023, the switch): whether this browser shows the chat.
 * - 1: off in a browser that never opened the test link, and off in what the server sends
 * - 2: an address with talk=on turns it on, also among other parameters, and it is kept after a
 *   reload; talk=off ends it; any other value changes nothing
 * - 3: a browser that refuses storage has it on until the page is reloaded, and nothing breaks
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
  it("is off in a browser that never opened the test link", () => {
    expect(renderHook(() => useTalkOn()).result.current).toBe(false);
    expect(localStorage.getItem(TALK_KEY)).toBeNull();
  });

  it("is turned on by talk=on in the address, and remembers it", () => {
    load("/works?talk=on");
    expect(renderHook(() => useTalkOn()).result.current).toBe(true);
    expect(localStorage.getItem(TALK_KEY)).toBe("on");
  });

  it("reads talk=on among the parameters a chat app adds to a link", () => {
    load("/?fbclid=IwAR0abc&talk=on&utm_source=messenger#works");
    expect(renderHook(() => useTalkOn()).result.current).toBe(true);
  });

  it("stays on after a reload, and on a page reached without the parameter", () => {
    load("/works?talk=on");
    renderHook(() => useTalkOn());
    load("/life");
    expect(renderHook(() => useTalkOn()).result.current).toBe(true);
  });

  it("is turned off by talk=off, which forgets the mark", () => {
    localStorage.setItem(TALK_KEY, "on");
    load("/quiz?talk=off");
    expect(renderHook(() => useTalkOn()).result.current).toBe(false);
    expect(localStorage.getItem(TALK_KEY)).toBeNull();
    load("/quiz");
    expect(renderHook(() => useTalkOn()).result.current).toBe(false);
  });

  it("ignores any other value, in the address and in storage", () => {
    load("/?talk=yes");
    expect(renderHook(() => useTalkOn()).result.current).toBe(false);
    localStorage.setItem(TALK_KEY, "1");
    load("/?talk=");
    expect(renderHook(() => useTalkOn()).result.current).toBe(false);
    localStorage.setItem(TALK_KEY, "on");
    load("/?talk=maybe&x=1");
    expect(renderHook(() => useTalkOn()).result.current).toBe(true);
  });

  it("reads the address once: a change without a page load is not seen", () => {
    load("/works?talk=on");
    const { result, rerender } = renderHook(() => useTalkOn());
    window.history.replaceState(null, "", "/works?talk=off");
    rerender();
    expect(result.current).toBe(true);
    expect(localStorage.getItem(TALK_KEY)).toBe("on");
  });

  it("is on until the reload in a browser that refuses storage, and nothing breaks", () => {
    const boom = () => {
      throw new Error("blocked");
    };
    vi.stubGlobal("localStorage", { getItem: boom, setItem: boom, removeItem: boom });
    load("/works?talk=on");
    expect(renderHook(() => useTalkOn()).result.current).toBe(true);
    load("/works");
    expect(renderHook(() => useTalkOn()).result.current).toBe(false);
    load("/works?talk=off");
    expect(renderHook(() => useTalkOn()).result.current).toBe(false);
  });

  it("is off in what the server sends, whatever the browser holds", () => {
    localStorage.setItem(TALK_KEY, "on");
    load("/works?talk=on");
    expect(renderToString(<Probe />)).toBe("<p>off</p>");
  });

  it("is read again after the reset, by a page that is already drawn", () => {
    render(<Probe />);
    expect(screen.getByText("off")).toBeInTheDocument();
    act(() => load("/works?talk=on"));
    expect(screen.getByText("on")).toBeInTheDocument();
    localStorage.clear();
    act(() => load("/works"));
    expect(screen.getByText("off")).toBeInTheDocument();
  });

  it("holds the switch and nothing else", () => {
    expect(Object.keys(theSwitch).sort()).toEqual(["TALK_KEY", "resetTalk", "useTalkOn"]);
  });
});
