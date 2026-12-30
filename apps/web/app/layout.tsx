import type { Metadata, Viewport } from "next";
import { Allura, Nunito, Old_Standard_TT } from "next/font/google";
import "./globals.css";
import { RegisterServiceWorker } from "@/components/pwa/RegisterServiceWorker";
import { NO_FLASH_SCRIPT } from "@/components/theme/theme";
import { LANG_SCRIPT } from "@/lib/i18n/script";
import { siteMeta } from "@/lib/site/share";
import { Providers } from "./providers";

// Nunito for the controls and labels (D28); Old Standard TT, a nineteenth
// century book face, for the reading text; Allura, a formal script, for the
// wordmark, the banner unit titles and the "In Rizal's voice" header (plan
// 013, D40). Allura replaced Pinyon Script in plan 013 G: Pinyon's capital I
// is drawn like a J ("RizalAJ", "Jbarra's"), Allura's carries bars and reads
// as an I. All Open Font License, all self-hosted by next/font.
const nunito = Nunito({
  variable: "--font-sans",
  subsets: ["latin", "latin-ext"],
  weight: ["400", "600", "700", "800"],
  display: "swap",
});

const oldStandard = Old_Standard_TT({
  variable: "--font-serif",
  subsets: ["latin"],
  weight: ["400", "700"],
  style: ["normal", "italic"],
  display: "swap",
});

const allura = Allura({
  variable: "--font-script",
  subsets: ["latin"],
  weight: "400",
  display: "swap",
});

// The title is what a browser's tab, a bookmark, a search result and a screen
// reader's first words say (plan 024). The front page, a lesson and practice
// keep the site's name alone. Each page of the menu, and the contents page,
// names itself in a layout.tsx beside its page.tsx, and the template puts the
// site's name after it: "Works | RizalAI". The name lives in a layout because
// those pages are client components, and Next.js reads metadata only from
// server files. It is English, as everything the server sends is
// (docs/tech-debt.md, item 63).
// What a shared link shows in a post or a message (the picture, the title and
// the line under it) is in lib/site/share.ts with the title and description (plan 030).
export const metadata: Metadata = {
  ...siteMeta,
  manifest: "/manifest.json",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "RizalAI" },
};

// The browser chrome color per scheme. Hex, because the browser reads it
// before any CSS loads (allowlisted in lib/theme/no-hardcoded-colors.test.ts).
// This is the only place the pair lives: the viewport renders one meta per
// scheme, and <html> carries the pair as data attributes for the theme
// button and the inline script (components/theme/theme.ts).
const THEME_COLOR = {
  light: { media: "(prefers-color-scheme: light)", color: "#12284a" },
  dark: { media: "(prefers-color-scheme: dark)", color: "#09162a" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  // For a phone's on-screen keyboard (plan 032). Chrome on Android lays the keyboard over the page and leaves
  // the page's size alone, so the foot of the chat's sheet, where the text box is, was behind the keyboard on
  // the owner's phone. "resizes-content" asks for the keyboard to shrink the page instead: the sheet is sized
  // from the page, so it ends above the keyboard. The chat's text box is the site's only text field. Safari on
  // an iPhone does not know this setting; there the sheet measures the keyboard itself (components/talk/TalkWindow.tsx).
  interactiveWidget: "resizes-content",
  // The logo's navy, the header bar, in light and the navy page in dark (plan 016, D46);
  // the theme button repoints both metas at a stored choice.
  themeColor: [THEME_COLOR.light, THEME_COLOR.dark],
  colorScheme: "light dark",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    // suppressHydrationWarning: the inline script may set data-theme and lang on
    // <html> before React hydrates, which is intended.
    <html
      lang="en"
      className={`${nunito.variable} ${oldStandard.variable} ${allura.variable}`}
      data-theme-color-light={THEME_COLOR.light.color}
      data-theme-color-dark={THEME_COLOR.dark.color}
      suppressHydrationWarning
    >
      <head>
        {/* Applies a stored theme and language choice, and marks a returning learner, before the first paint (plans 013, 014 and 017). */}
        <script dangerouslySetInnerHTML={{ __html: NO_FLASH_SCRIPT + LANG_SCRIPT }} />
      </head>
      {/* Below md the classes are the phone layout, unchanged. From md up the
          column becomes a framed card on the desk background (plan 009), a
          720px reading column (plan 010, D38). A page that sets
          data-layout="wide" on its root widens the frame for its own columns.
          From xl (1280px) the frame goes away (plan 011): the body takes the
          app background, the wrapper loses its border, corners and shadow,
          a wide page gets the full width (it caps itself), and every other
          page keeps the wrapper as its 720px reading column. */}
      <body className="min-h-dvh bg-background text-foreground antialiased md:bg-desk md:bg-calado md:px-6 md:py-8 xl:bg-background xl:bg-none xl:py-0">
        <Providers>
          <div
            data-app-column
            className="mx-auto flex min-h-dvh w-full max-w-md flex-col md:min-h-[calc(100dvh-4rem)] md:rounded-3xl md:border md:border-border md:bg-background md:shadow-xl md:max-w-(--frame-w) md:has-[[data-layout=wide]]:max-w-3xl lg:has-[[data-layout=wide]]:max-w-6xl xl:min-h-dvh xl:rounded-none xl:border-0 xl:[box-shadow:none] xl:has-[[data-layout=wide]]:max-w-none"
          >
            {children}
          </div>
        </Providers>
        <RegisterServiceWorker />
      </body>
    </html>
  );
}
