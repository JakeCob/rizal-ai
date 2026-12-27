/**
 * Behaviors (plan 017): who has been here before.
 * - a browser with nothing stored is a first-time visitor
 * - marking the visit is remembered on this device, and tells the page at once
 * - a blocked storage still remembers for this page
 * - the inline script marks <html> before the first paint, so a returning
 *   learner never sees the landing page flash
 */
import { renderHook, act } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { VISIT_KEY, VISIT_SCRIPT, forgetVisit, hasVisited, markVisited, useVisited } from "./visit";

beforeEach(() => {
  localStorage.clear();
  forgetVisit();
  delete document.documentElement.dataset.visited;
});
afterEach(() => vi.restoreAllMocks());

describe("visits", () => {
  it("treats an empty browser as a first visit", () => {
    expect(hasVisited()).toBe(false);
    expect(renderHook(() => useVisited()).result.current).toBe(false);
  });

  it("remembers a marked visit on this device and tells the page at once", () => {
    const { result } = renderHook(() => useVisited());
    act(() => markVisited());
    expect(result.current).toBe(true);
    expect(localStorage.getItem(VISIT_KEY)).toBe("1");
    expect(document.documentElement.dataset.visited).toBe("1");
  });

  it("reads a visit stored on an earlier day", () => {
    localStorage.setItem(VISIT_KEY, "1");
    expect(hasVisited()).toBe(true);
  });

  it("remembers for this page when storage is blocked", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(hasVisited()).toBe(false);
    markVisited();
    expect(hasVisited()).toBe(true);
  });

  it("marks <html> from the inline script when a visit is stored, and not otherwise", () => {
    new Function(VISIT_SCRIPT)();
    expect(document.documentElement.dataset.visited).toBeUndefined();
    localStorage.setItem(VISIT_KEY, "1");
    new Function(VISIT_SCRIPT)();
    expect(document.documentElement.dataset.visited).toBe("1");
  });
});
