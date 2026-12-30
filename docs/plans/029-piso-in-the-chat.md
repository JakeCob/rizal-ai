# Plan 029: Piso is seen inside the chat, and greets beside its button

Status: built, 2026-12-30. Decision D56. Asked by the owner on the day the site was shared, with Piso live and speaking as Rizal (plans 027 and 028).

## Phase 0: Setup

What was asked, in the owner's words: "can the piso image be in the chat window and seem like the one responding or has an animation of it speaking. Also can we add a chat bubble on the chat icon like talk to me, kausapin mo ako. something like that".

Read as two parts. The coin inside the window, placed so that the answers are seen to come from it, with motion while it answers. And a small greeting beside the round button, in the owner's words for both languages. No question was put to the owner first: each choice below has a plain default and is small to change, and they are listed for the owner in the pull request.

Choices made, each one the owner may turn:

- "Speaking" is the whole coin rocking, with three dots after "Writing an answer". Not a mouth that moves: that would be an edit of the portrait on a licensed photograph (D56).
- The greeting shows for 8 seconds, once per load, and never again once the chat has been opened on that device.
- The greeting says "Talk to me" and "Kausapin mo ako", exactly as the owner wrote them.

### Behaviors

The coin in the chat:

1. Given the chat open, as the sheet or the small window, then Piso's coin is beside the title, as a picture a screen reader passes over, and the window's name is still "Talk to Piso".
2. Given an entry of Piso's, then the coin is beside the speaker's name. Given the reader's own entry, then it has no picture.
3. Given an answer being written, then the coin beside it rocks, and three dots rise in turn after the words.
4. Given the answer has just come in, then its coin rocks a few times more and comes to rest.
5. Given a chat put up with a conversation already in it, then no coin moves.
6. Given reduced motion, then no coin moves and the dots are still.

The greeting:

7. Given a visitor who has not opened the chat, when the round button has been there 1.2 seconds, then a bubble beside it says "Talk to me" or "Kausapin mo ako", and it leaves by itself after 8 seconds.
8. Given the greeting, when it is pressed, then the chat opens as on a press of the button, flip and all.
9. Given the greeting has shown once, when the visitor goes to another page, then it does not show again in that load.
10. Given the chat has been opened on a device, then the greeting is never shown there again.
11. Given a screen 320 wide, in either language, then the greeting is inside the screen, covers no part of the coin, and does not widen the page; the button is still 56px with its own name.
12. Given a screen reader, then the greeting is not said (the button's name already says it).
13. Given a browser that refuses storage, then the greeting shows and nothing breaks.

### Phases and what depends on what

One phase, web only. Nothing in the API, the contracts or the content. It depends on plan 028's coin and flip.

## Phase 1: Document

D56 in DECISIONS.md. SPEC.md 4.2, the rules for the chat (and one line there that still said D51's "never as Rizal", corrected to D54). docs/architecture.md. docs/tech-debt.md 85. docs/rollback.md, Plan 029.

## Phase 2: Plan

Tests first, in this order: PisoCoin (no mark, talking, once), the greeting (eight tests with a stepped clock), the conversation (coin beside entries, rocking, not on a chat put up again), the window (coin beside the title in both forms), the strings. Then the code, then the browser tests.

- [x] Failing unit tests, run and seen to fail
- [x] PisoCoin takes `mark` and `talking`
- [x] The coin beside the title and beside Piso's entries
- [x] The rocking, the dots and the greeting's slide in app/globals.css, all inside "no reduced motion"
- [x] Greeting.tsx, drawn inside the round button
- [x] Strings in en.ts and tl.ts (the owner's own words)
- [x] Browser tests start as a device that has met Piso, so no greeting lies over what they measure; the greeting's own tests start from an empty browser
- [x] Browser tests of the greeting and of the coin in the chat
- [x] The whole browser suite on the Turbopack dev server
- [x] Looked at in Chromium and WebKit, light and dark, both languages
- [x] The owner chose the rocking coin over a moving mouth, and asked for the merge (2026-12-30)
- [ ] The owner's look on a phone

## Phase 3: Implement

Red: six unit tests failed and one file could not load (the greeting did not exist), then two more when the rocking as an answer comes in was added. Green: 81 files, 946 unit tests pass, typecheck and lint clean.

How it is built, for a reader who knows Python better:

- `PisoCoin` is one component drawn in three places. Two switches tell them apart: `mark` (the speech mark, on the button only) and `talking` (true while writing, "once" as an answer comes in). The switches only add a class name; the motion itself is three short rules in the stylesheet, inside a block the browser skips for a reader who asked for reduced motion.
- The entry of an answer is replaced by a new element when its state changes (that was already so, for screen readers). A CSS animation starts when an element appears, so "rock a few times as the answer comes in" needs no timer: the new element carries the class and the browser plays it once.
- Whether an answer "has just come in" is one remembered fact per turn: this reader saw it being written. A chat that is put up again starts with that fact false, so old answers stay still.
- The greeting's coming and going are two timers, not an 8 second CSS animation: the site cuts every animation to nothing under reduced motion, and the greeting would then be over before it was seen.
- "Once per load" is a plain variable in Greeting.tsx. Every page has its own button, and they share that one variable for as long as the site stays loaded.
- The greeting is inside the button element, positioned to its left. That is why a press on it needs no code, and why it is hidden from screen readers by one attribute and not by a second control.

Scope check: nothing outside the chat's files, the stylesheet, the two string files, the browser tests' start state and the docs.

Self review:

- Security: no new input, no new request. One new mark in localStorage with the value "1".
- Performance: no new file is fetched (the small coins use the button's three files). The motion animates `transform` and `opacity` only. Greeting.tsx rides in the chat's on-demand part, not in the code every page loads.
- Accessibility: every new picture is hidden from screen readers; the names of the button and the window are unchanged and tested; nothing moves under reduced motion.

## Phase 4: Review

- Browser: the whole suite on the Turbopack dev server passed 140 with 79 skipped. Unit coverage 97.07, 93.63, 96.67, 98.09. Four new tests: the greeting at 320 wide in each language, a tap on the greeting, and the coin in the chat with and without reduced motion.
- Looked at: the greeting on a phone-sized and a wide screen; the sheet with the coin at the title and beside an answer, in English light and Tagalog dark, Chromium and WebKit. The rocking was measured in both (the coin's angle changes from frame to frame while writing; no animation once at rest).
- No feature flag: the chat's own switch (`?talk=off`, NEXT_PUBLIC_TALK) already takes all of it away.
- No independent review. Not seen on a real phone. Not heard in a screen reader.
- Knowledge share: an element that is replaced on a state change gets "play once on arrival" from CSS for free; an element that is edited in place does not.

## Phase 5: Retrospective

Written before the merge.

- What went well: one component for the coin in three places. The button's coin, its files and its screen reader rule were already tested, so the chat's coins cost two switches and no new picture.
- What went well: the "speaking" question was put to the owner with what was built and why, not before building. The default was cheap to build and cheap to turn, and the owner kept it.
- What I got wrong: my first screenshots of the chat were taken after pressing Enter, which does not send, so they showed an empty conversation and I looked at them as if they showed the coin answering. The second set sent with the button and measured the coin's angle from frame to frame.
- What I got wrong: the first build rocked the coin only while an answer was being written, which is 0.6 seconds with the sample answer. It passed its tests and would hardly have been seen. The rocking as the answer comes in was added after looking at the real timing.
- What I found on the way: SPEC.md's rules for the chat still said D51's "never as Rizal" after plan 028 had changed the voice. Corrected here. A change of voice should have been searched for in every doc, not only where I remembered it.
- Still open, in tech debt 85: no real phone, no screen reader heard by a person, no independent review, and the greeting lies over one line of the page while it shows.

