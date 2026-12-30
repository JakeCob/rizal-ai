import { defineConfig, devices } from "@playwright/test";

// The first deliverable is defined as a play-through on a phone browser, so
// every phone spec runs on the iPhone project, including the 200ms check,
// scroll.spec and screens.spec. The tablet (768x1024), desktop (1280x800)
// and wide (1920x1080) projects run only the desktop, tablet and wide specs,
// which check the wider layouts (plan 010, D38; plan 011 full-bleed from
// 1280px). Each of those files skips itself on the projects it is not for.
// The dev server runs with the mock API so the tests need no database or
// credentials.
const WIDE_SPECS = /(desktop|tablet|wide).*\.spec\.ts/;

const BASE = "http://localhost:3000";

// The chat's round button is shown to every visitor (plan 027, D53), a moment after a page has
// arrived. Every test starts as a device that chose ?talk=off, so the specs written for the pages
// themselves, and the layout baselines, measure a page that does not change under them. The specs
// of the chat turn it on through an address with ?talk=on (e2e/talk.ts), and the tests of what a
// new visitor gets start from an empty browser (e2e/talk.spec.ts).
// The same device has also opened the chat before ("met"), so the greeting beside the round button
// (plan 029) does not come up over what a test is measuring. Its own test starts from an empty browser.
export const CHAT_HIDDEN = (origin: string) => ({
  cookies: [],
  origins: [
    {
      origin,
      localStorage: [
        { name: "rizalai.talk", value: "off" },
        { name: "rizalai.talk.met", value: "1" },
      ],
    },
  ],
});

export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: BASE,
    storageState: CHAT_HIDDEN(BASE),
    trace: "retain-on-failure",
  },
  // iPhone 13 viewport, touch, and user agent, but on Chromium so CI only
  // needs one browser download.
  projects: [
    {
      name: "iphone",
      testIgnore: WIDE_SPECS,
      use: { ...devices["iPhone 13"], browserName: "chromium" },
    },
    {
      name: "tablet",
      testMatch: WIDE_SPECS,
      use: { ...devices["Desktop Chrome"], viewport: { width: 768, height: 1024 } },
    },
    {
      name: "desktop",
      testMatch: WIDE_SPECS,
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } },
    },
    {
      name: "wide",
      testMatch: WIDE_SPECS,
      use: { ...devices["Desktop Chrome"], viewport: { width: 1920, height: 1080 } },
    },
  ],
  webServer: {
    command: "pnpm dev",
    url: BASE,
    reuseExistingServer: !process.env.CI,
    env: { NEXT_PUBLIC_API_MODE: "mock" },
    timeout: 120_000,
  },
});
