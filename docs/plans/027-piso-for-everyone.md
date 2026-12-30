# Plan 027: Piso is shown to every visitor

Status: merged and live, 2026-12-30 (pull request 39). Decision D53. The owner asked for it on the day the site is shared, with the hidden chat of plans 023 and 026 merged (pull request 37).

## Phase 0: Setup

What was asked: "all goods now merge the chatbot". The chat was merged already, so I asked what was meant, and the owner chose "Show Piso to everyone now" over keeping it hidden (my recommendation) and over starting the chatbot of plan 018. The choice named its two costs: visitors get sample answers, labeled as a test version, and the coin's photograph is public with the questions of D52 open.

What changes: one file decides who sees the chat, lib/talk/switch.ts. Until now its answer was "off" unless the browser had opened an address with ?talk=on. Now it is "on" unless the device chose ?talk=off, or the build was made with NEXT_PUBLIC_TALK=off.

What does not change: the button, the window, the Talk page's chat, the stand-in, every string, and what the server sends. No Tagalog is new.

### Behaviors

1. Given a visitor who never opened a link with talk in it, when a page of the menu, the front page or the contents page has come alive, then the round button is offered as plan 023 describes (on the front page once its start button has left the screen), and nothing is stored on the device for it.
2. Given that visitor on the Talk page, then the chat itself is in the page, with the line that Piso is an AI guide and the line "Test version: every answer here is a sample."
3. Given that visitor inside a lesson or in practice, then there is no button.
4. Given any address with ?talk=off, then the chat is gone from this device, on that page and on every later one, until an address with ?talk=on is opened. The two also work among the parameters a chat app adds to a link. Any other value changes nothing.
5. Given a browser that refuses storage, then what the address asked for holds for that page, and the next page is back to the chat shown. Nothing breaks.
6. Given a build made with NEXT_PUBLIC_TALK=off, then the site is the hidden build of plan 023: no visitor sees the chat, and ?talk=on is the test link again.
7. Given what the server sends, then it is a page without the chat, as before, so the server's page and the browser's first drawing agree and the pages stay static.
8. Given a device that hid the chat, then a page holds no element of the chat and asks for none of its files, nor for the coin's photograph (plan 023's behavior 1, now for that device).

### Not in this plan

A way for a visitor to put the button away from the page itself. The chatbot (plan 018). New wording for the front page's band, which keeps "Coming later". A skeleton for the Talk page while the chat's file is on its way.

### Risks, and what I did about each

- A visitor takes a sample answer for a real one. The two labels are in every chat screen and are checked by the new visitor's browser test.
- The button disturbs a page that was only ever tested without it. I ran the whole browser suite once with the chat on for everyone before deciding how the tests should start: see Phase 3.
- The layout baselines. They must come from GitHub's runner, and the button arrives a moment after the page, which a picture taken at once may or may not catch. The tests of the pages therefore start as a device that hid the chat, and the baselines are not touched.
- Going back on launch day. Two ways, neither needs the other: the build setting, or a revert (docs/rollback.md).

## Phase 1: Document

This plan, D53, SPEC.md 4.2, docs/architecture.md, docs/deploy.md and apps/web/.env.example (the build setting), tech debt 83, and the rollback entry "Plan 027".

## Phase 2: Plan

- [x] The switch's unit tests rewritten for the new answer, and seen failing
- [x] The switch
- [x] The unit tests that took "off" for granted now choose it
- [x] The whole browser suite once with the chat on for everyone, to see what it disturbs
- [x] The browser tests start as a device that hid the chat; new tests start as a new visitor
- [x] The whole browser suite on the Turbopack dev server
- [x] A production build: the pages are still static
- [ ] An independent review (not done: see Phase 4)
- [ ] The owner looks at it on a real phone

## Phase 3: Implement

### Red

lib/talk/switch.test.tsx, rewritten first: 7 of 16 failed against the old switch ("expected false to be true" for the new visitor, "expected null to be 'off'" for the stored choice, and the hidden build's test of any other value of the setting).

With the switch changed, 9 tests in four other files failed, each because it took "off" for granted: the Talk page "as it was", four pages that "hold nothing of the chat", the "Coming later" test of the menu pages, and the two tests of TalkSpot. Each now chooses off the way a device does, with the stored "off".

### What the whole suite said with the chat on for everyone

Before changing how the browser tests start, I ran all of them once against the new default: 124 passed, 7 failed, 79 skipped. Each of the seven, looked at:

- Three tests of the chat that began with "the chat is off" (talk.spec.ts). Expected.
- The layout baseline of the six screens: the contents page is 65px taller with the button's strip. Expected, and the reason the page tests start with the chat hidden.
- The contents page's foot menu "is the same band as on the other pages", at 1920px: 68px with no top line on one page, 69px with a line on the other. A matter of when the test measured: the first page before the button's strip had arrived, the second after. Measured again once settled, at 1920, 1280, 768 and 390px on three pages: the same band on all from 1024px (below that the contents page keeps its strip before the start bar, as plan 023 built it).
- "A link that takes the keyboard's focus is not left behind the start bar", on a short phone: 12px behind. Also the test: it put the focus on the link before the chapters had arrived, and they then pushed it down. Measured once the chapters are there, with the chat on and off, seven times: the link ends at 464px and the bar starts at 464 or 477px. The test now waits for the start button first.
- The life page's Back test: the flaky one of tech debt 80. It passed on the next run.

So the run found two tests that depended on timing and no fault in a page.

### Green

- 78 files, 921 unit tests pass; typecheck and lint clean.
- The browser tests now start as a device that hid the chat (playwright.config.ts, CHAT_HIDDEN), the chat's tests turn it on with ?talk=on as before, and four new tests start from an empty browser: the button and the window with both labels, the chat on the Talk page, no button in a lesson and the front page's wait, and ?talk=off with ?talk=on.
- 921 unit tests with coverage at 97.02, 93.42, 96.59 and 98.02 percent.
- The whole browser suite on the Turbopack dev server, the way GitHub runs it: 135 passed, 79 skipped, none failed. No layout baseline changed.
- A production build: every page is still static except the lesson, as before. The sizes were not compared with main's byte for byte; the switch grew by a few lines and nothing else in a page's own files changed.

### As built

- lib/talk/switch.ts: the address decides if it says on or off, and the choice is stored; else the stored choice; else the build (shown, unless NEXT_PUBLIC_TALK is "off"). ?talk=off now stores "off" where it used to remove the mark.
- The server's answer stays "off". An answer of "on" would make a device that chose ?talk=off fetch the chat's files once before it noticed, since React asks for them right after the first drawing.
- No component changed. Comments in five files, and the docs named in Phase 1.

## Phase 4: Review

Self review: the label lines are untouched and tested for the new visitor; no string is new; nothing is stored for a visitor who does nothing; the hidden build is one setting away and tested in the unit tests (it cannot be tested in the browser suite, which runs one build).

No independent review was done: the change to the code is one function of twelve lines with sixteen unit tests, and the owner asked for it to go out the same day. That is a judgment, recorded as one.

Not checked by anyone: a real phone, a screen reader heard by a person, and the hidden build in a browser.

### After the merge

GitHub's six checks passed on the pull request, and it was merged on the owner's word. On the live site, in a phone-sized browser with nothing stored: the coin button shows on /works and /chapters with its photograph, the window opens with both label lines, the Talk page shows the chat and no "Coming later", the front page has no button at its top, ?talk=off hides it all and the next page is still without it, and the console has no error.

## Phase 5: Retrospective

- What went well: the hidden switch of plan 023 made this a change to one function. Showing the chat to everyone was a new default, not a new feature, and the way back is a setting.
- What went well: running the whole browser suite once with the chat on before deciding how the tests should start. It cost three minutes and turned "the pages are probably fine with the button" into something measured, and it found two tests that depended on timing.
- What I got wrong: I read "merge the chatbot" as possibly meaning something that was already done, and it was right to ask, but my first two reports that day had not said plainly enough that merged and hidden is not the same as live. The owner had to ask twice to get what they wanted.
- What I would not repeat: merging without the retrospective written. Plan 026 had its retrospective before the merge; this one was written after, on a branch of its own.
- Left open, all in tech debt 83: the 50 kB every visitor now fetches, the moment of "Coming later" on the Talk page, baselines that do not picture the button, and no independent review.

