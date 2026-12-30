# Plan 031: the front page's Talk band invites to the chat

Status: built, 2026-12-30. No new decision: it follows D53 (Piso is shown to every visitor) and uses the greeting of D56.

## Phase 0: Setup

Since plan 027 every visitor has the chat, and the front page's band "Talk to Piso" still said "Coming later" (docs/tech-debt.md, item 83). Asked "so what now" on the day of the launch, I named this as one of two small fixes, and the owner said "yes pls".

### Behaviors

1. Given a browser that shows the chat, when the front page's Talk band is in view, then it has no "Coming later", and under the line about Piso there is a button, "Talk to me" ("Kausapin mo ako"), with Piso's coin in it, that leads to the Talk page, where the chat is.
2. Given that band, then the line that says AI writes the answers and that they are not Rizal's own words is still there, before the button.
3. Given a device that hid the chat (?talk=off, or the hidden build), then the band says "Coming later" and has no link, as before.
4. Given the Talk page, then its own use of the band is unchanged: "Coming later" until the chat's file has arrived, and where the chat is hidden.
5. Given the navy band, in the light and the dark scheme, then the button's words and line are light on navy.

### Choices

- The button is a link to the Talk page, not a second way to open the small window. The Talk page has the chat at full size, the link works before the chat's file has arrived, and the round button is already on the front page for the window.
- Its words are the greeting the owner wrote for plan 029, so no new string and no new Tagalog to approve.

## Phase 1: Document

docs/tech-debt.md, item 83 (the sentence about the band). docs/rollback.md, Plan 031.

## Phase 2: Plan

- [x] Failing unit tests of the band (components/landing/Landing.test.tsx)
- [x] `TalkSection` takes `invites`; the front page hands in the chat's switch
- [x] Browser tests: a new visitor is invited and arrives at the chat; a device that hid the chat sees "Coming later"
- [x] Looked at in the light and dark scheme, both languages, phone and wide
- [x] The whole unit and browser suites

## Phase 3: Implement

Red: two tests failed (no link in the band, in English and in Tagalog). Green: the numbers are under Phase 4.

How it is built, for a reader who knows Python better:

- The band is one component used by two pages. A switch, `invites`, tells it which ending to draw. The front page reads the chat's switch (`useTalkOn`, the same one the round button obeys) and hands it in. The Talk page hands in nothing, so its band stays the "Coming later" it shows while the chat loads.
- The server builds the page once for everyone and cannot know what a browser has stored, so the page arrives with "Coming later" and the browser swaps in the button when it has read its own storage. The band is several screens down, so nobody sees the swap.
- The button uses the app's outlined look. The filled look is navy in the light scheme and would not show on a navy band.

Scope check: two components, their tests, two docs.

Self review:

- Security: a link to a page of the site. Nothing stored, nothing sent.
- Performance: the coin's picture is the file the round button has already fetched. The component for the coin is a few lines and has no parts of the chat in it.
- Accessibility: the link's name is its words; the coin is hidden from screen readers; the button is 52px tall.

## Phase 4: Review

- Tests: 81 files, 948 unit tests pass (coverage 97.08, 93.66, 96.67, 98.09), typecheck and lint clean. The whole browser suite on the Turbopack dev server passed 142 with 79 skipped, two of them new.
- No layout baseline changed: the page tests start as a device that hid the chat, where the band is as it was.
- No feature flag: the chat's own switch decides it.
- No independent review. Not seen on a real phone.

## Phase 5: Retrospective

Written before the merge.

- What went well: the owner's greeting from plan 029 was already approved in both languages, so the button needed no new words and no wait.
- What I would do differently: plan 027 turned the chat on for everyone and left this band saying "Coming later" as a line in the tech debt list. It was a visible contradiction on the front page on launch day. When a switch is flipped for everyone, every place that describes the old state belongs in the same change.
- Still open, in item 83: the server sends "Coming later" first on the Talk page, where it can be seen for a moment.

