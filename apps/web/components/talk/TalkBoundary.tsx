"use client";

import { Component, Suspense } from "react";

/**
 * What stands around each part of the chat (plan 023), so that a fault in the
 * chat can never take the page with it.
 *
 * Frontend notes for a reader who knows Python better:
 * - If a part breaks while React draws it, React throws the error up the
 *   tree. With nothing to catch it the whole page would be replaced by an
 *   error screen. An error boundary is React's try/except for drawing, and it
 *   can only be written as a class: this one draws nothing in place of the
 *   broken part, so the page stays whole and the chat is simply gone until a
 *   reload. The Talk page hands in a `fallback` to draw instead of nothing:
 *   its "Coming later" band (TalkPageChat.tsx).
 * - Suspense is the same idea for waiting: if anything inside ever waits for
 *   data while drawing, only the chat shows nothing meanwhile, not the page.
 * - A file of the chat that fails to load is not an error at all, and does
 *   not come through here: see part.ts.
 * - React itself reports what was caught on the console, so nothing is logged here.
 * - The round button and the window each put this around themselves
 *   (TalkButton.tsx, TalkWindow.tsx). It is not put around them from the
 *   root of the app: the root's code is downloaded by every page with the
 *   chat off, and this file comes only with the chat.
 */
class Quiet extends Component<{ children: React.ReactNode; fallback?: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? (this.props.fallback ?? null) : this.props.children;
  }
}

export function TalkBoundary({ children, fallback }: { children: React.ReactNode; fallback?: React.ReactNode }) {
  return (
    <Quiet fallback={fallback}>
      <Suspense fallback={null}>{children}</Suspense>
    </Quiet>
  );
}
