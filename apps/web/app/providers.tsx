"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { TalkHost } from "@/components/talk/TalkHost";

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 60_000, retry: 1, refetchOnWindowFocus: false },
        },
      }),
  );
  return (
    <QueryClientProvider client={queryClient}>
      {/* The chat's one place (plan 023): around every page, so that a page's TalkSpot can ask it for the round
          button, and with the chat window after the page, outside it, so the window stays open from page to
          page and the keyboard reaches it after the page's foot menu. It draws nothing until the chat is on. */}
      <TalkHost>{children}</TalkHost>
    </QueryClientProvider>
  );
}
