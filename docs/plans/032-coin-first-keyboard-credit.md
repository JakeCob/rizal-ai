# Plan 032: the coin on the first screen, the keyboard, and where the photograph is credited

Status: built, 2026-12-30. Decision D58. Three reports from the owner's Android phone on the day the site was shared.

## Phase 0: Setup

In the owner's words:

- "in the landing page why do I need to scroll down to show the chat bubble?" Then, to my offer to show the coin at once and hide it only where it would cover the start button: "yes pls".
- "also when I try to type in my phone through the chat, my keyboard is cobering the input box". Asked which chat and which phone: the coin's pop-up, Android, Chrome.
- "also remnove the credits of the image of the piso coin".

### Behaviors

The coin on the first screen:

1. Given the front page, when it opens, then the round button is on the first screen, unless it would lie on the start button or the link under it, or within 8px of one.
2. Given a screen where it would (measured: 320 by 568 in Tagalog), then the button is away, and it comes when the page has been scrolled far enough that its place is clear, with the start button still on screen.
3. Given the button on the first screen, then it and its greeting lie on no link or button of the page.
4. Given a reader who arrives with the window open, then the button stays, also where it would lie on a link, until its place is clear.
5. Given a page with no marked link, then the button is there at once and nothing listens to scrolling.

The keyboard:

6. Given any page, then the viewport tag asks the browser to shrink the page above an on-screen keyboard, and does not take zooming away.
7. Given the sheet in a window the size an Android phone has left above its keyboard (360 by 330, 412 by 480), in both languages, then the close button, the label, the text box and Send are in view.

The credit:

8. Given the chat, open and empty, then it has the hint and no credit line, and no link before the text box.
9. Given the contact band, on the front page and on the Contact page, then its small print credits the photograph: the photographer and the changes, linked to the picture, and the license, linked to its text, each opening in a new tab and saying so to a screen reader, in both languages.
10. Given the repository, then the photograph's record says where the credit is shown.

### What was found

The keyboard. The sheet is a Base UI Drawer with its VirtualKeyboardProvider, which finds the keyboard's height as the window's inner height less the visual viewport's height, and hands it to the sheet as a CSS variable that lifts the text box. That holds where the keyboard shrinks only the visual viewport and the inner height stays (Safari on an iPhone). Reports differ on what Chrome on Android gives for the inner height while its keyboard is up; if it shrinks too, the difference is nothing and the box is not lifted, which is what the owner saw. I could not show a phone's keyboard on the dev machine, so the fix does not rest on which report is right: the page asks Chrome to shrink the page itself, and the sheet, sized from the page, ends above the keyboard.

The coin. On nine screen sizes in both languages the coin's place met the start button on one: 320 by 568 in Tagalog, where the title takes more lines.

The credit. The license (CC BY-SA 4.0) asks for a credit, so "remove" was read as "out of the chat", and the credit moved to the site's small print. The owner is told this in the report and can ask for another place.

### Phases and what depends on what

One pull request, three commits of code, one per part, then the browser tests and the docs. Web only.

## Phase 1: Document

D58 in DECISIONS.md. SPEC.md 4.2 (the front page's rule). docs/tech-debt.md 86. docs/rollback.md, Plan 032. public/piso/SOURCE.md (where the credit is shown).

## Phase 2: Plan

- [x] Failing unit tests of the front page's rule (8 failed)
- [x] The rule: a marker for the coin's place in the holder, and a measured check against the marked links on scroll, resize and growth of the page
- [x] The link under the start button is marked too
- [x] Failing unit tests of the viewport setting, the credit's place and the record (5 failed)
- [x] The viewport setting
- [x] The credit out of the chat and into the contact band; the record updated
- [x] Browser tests: the walk of every page under the new rule; the first screen with the coin and the greeting; the short phone in Tagalog; the tag; the sheet in two keyboard-sized windows; the credit's place
- [x] Measured and looked at: nine sizes, two languages
- [x] The whole unit and browser suites
- [ ] The owner types in the chat on the Android phone after the deploy

## Phase 3: Implement

Red: 8 unit tests of the rule, then 5 of the setting, the credit and the record. Green: the numbers are under Phase 4.

How it is built, for a reader who knows Python better:

- The rule used to ask the browser "is the start button on screen?". It now asks "would the coin lie on it?", which needs two boxes in the same coordinates. The holder that carries the coin has an unseen marker exactly where the coin rests, there whether the coin is drawn or not, and the browser gives the marker's box and each marked link's box. The check runs when the page scrolls, when the window changes size, and when the page grows or shrinks, at most once per frame, and only on a page that has marked links.
- The keyboard fix is one line in the root layout's `viewport` object, which Next.js writes into the viewport tag. No script.
- The credit is the same two links with the same two strings, drawn by the contact band and no longer by the conversation.

Scope check: the chat's button and conversation, the front page's links and contact band, the root layout's viewport, their tests, the photograph's record and the docs.

Self review:

- Security: no input, no request, nothing stored.
- Performance: on the front page, three boxes are read per frame while it scrolls, and nothing is written unless the answer changes. Off the front page nothing listens.
- Accessibility: the marker is hidden from screen readers and takes no presses. The chat has two fewer stops before its text box. The credit's links say they open a new tab.

## Phase 4: Review

- Tests: 83 files, 973 unit tests pass (coverage 97.01, 93.47, 96.69, 98.13), typecheck and lint clean. The whole browser suite on the Turbopack dev server passed 153 with 79 skipped.
- Looked at: the first screen at 390 by 844 in English and 360 by 640 in Tagalog with the coin and the greeting; the contact band at 390 in English and 320 in Tagalog.
- No feature flag.
- No independent review. Not seen on a real phone, and the keyboard part cannot be seen anywhere else.
- Knowledge share: on Android the on-screen keyboard does not change the page's size unless the page asks; anything pinned to the page's foot is behind it. `interactive-widget=resizes-content` asks.

## Phase 5: Retrospective

Written before the merge.

- What went well: asking which chat and which phone before touching the keyboard. I had been reading the Talk page's code, which was not where it happened.
- What went well: measuring the first screen on nine sizes before writing the rule. The old rule had been written for a case that turned out to be one size in one language.
- What I got wrong, in plan 023: I took the library's keyboard handling as proof that the keyboard was handled, and the plan's own note said no test could show a phone's keyboard. The owner's phone check was the only test there was, it was never done on Android, and the site was shared without it.
- What I got wrong, in plan 023: the front page's rule hid the coin on every phone to protect one. The owner asked where the coin was twice before I offered to change it.
- What I cannot claim: that the keyboard is fixed. The setting is the documented way to get the behavior the sheet needs, and the sheet is tested at the sizes that behavior gives. Only the owner's phone can say.
- Still open, in tech debt 86: the owner's report after the deploy, other Android browsers, and a real iPhone.

