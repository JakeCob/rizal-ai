"use client";

import { createContext, useContext, type ComponentType } from "react";

export type TalkSpotProps = {
  /** Where the spot is: before the foot menu (every page), or before the contents page's start bar. */
  where?: "foot" | "bar";
  /** For a page with a spot on each side of 1024px (the contents page): the side this one is for. */
  at?: "under-lg" | "from-lg";
  /** Before the start bar while that bar is there: how high the button sticks, as a class (ON_READING_BAR). */
  stick?: string;
};

/**
 * What the root of the app offers its pages: the round button with the strip
 * it rests in, once the chat is on and the button's file has arrived
 * (TalkHost.tsx). Nothing otherwise, and nothing where there is no TalkHost.
 */
export const TalkOffer = createContext<ComponentType<TalkSpotProps> | null>(null);

/**
 * The place of the chat's round button in a page (plan 023, D50). A page puts
 * it where the button should come to rest at the page's end: SitePage before
 * the foot menu, the contents page also before its start bar.
 *
 * With the chat off this is nothing: no element, and no request for the
 * button's file. Since plan 027 (D53) off is a device that chose ?talk=off,
 * or the hidden build. The browser tests of the pages start that way, which
 * is what keeps the layout baselines (e2e/layout.spec.ts) as they were.
 *
 * Frontend note for a reader who knows Python better: this file is the only
 * part of the chat in a page's own JavaScript, so it is kept to these few
 * lines and imports nothing but React. It does not look at the switch
 * itself. It asks React's context, a value a component higher up hands to
 * everything drawn inside it, and TalkHost at the root of the app is the one
 * that reads the switch, fetches the button and hands it down. What the spot
 * looks like is in TalkButton.tsx.
 */
export function TalkSpot(props: TalkSpotProps) {
  const Offered = useContext(TalkOffer);
  return Offered ? <Offered {...props} /> : null;
}
