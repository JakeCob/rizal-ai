"use client";

import { SitePage } from "@/components/SitePage";
import { TalkSection } from "@/components/landing/sections";
import { part } from "@/components/talk/part";
import { useTalkOn } from "@/lib/talk/switch";

// The page's chat is a file of its own, fetched only in a browser that has the chat on (plan 023).
const usePageChat = part(() => import("@/components/talk/TalkPageChat"));

/**
 * Talk in the menu (plan 021). For every visitor today it says the chat is
 * coming later (plan 018). In a browser that opened the test link (plan 023,
 * D50) it shows the chat itself, in the page, in place of that band.
 *
 * talk={false}: this page has no round chat button, since the chat itself
 * belongs here. The chat window closes itself on this page for the same
 * reason (components/talk/TalkWindow.tsx), so there is one chat, not two.
 *
 * Frontend notes for a reader who knows Python better:
 * - With the chat off this page must stay exactly what it was and download
 *   nothing of the chat. A plain import of the chat at the top of this file
 *   would put all of it into the page's first download. `part` (see
 *   components/talk/part.ts) asks for the file only once the chat is on, and
 *   answers null until it has arrived, and for good if it never does.
 * - So "Coming later" is what shows first, also with the chat on: the server
 *   cannot know what a browser has stored, and the file takes a moment. It
 *   is also what stays if the file fails, and what comes back if the chat
 *   breaks while it draws (the fallback handed in below).
 */
export default function TalkPage() {
  const on = useTalkOn();
  const PageChat = usePageChat(on);
  const later = <TalkSection heading="h1" className="flex-1" />;
  return <SitePage talk={false}>{on && PageChat ? <PageChat fallback={later} /> : later}</SitePage>;
}
