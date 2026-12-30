# Plan 028: Piso speaks as Rizal, and the coin flips when pressed (the new picture is held)

Status: built, 2026-12-30. Decisions D54 and D55. Three requests from the owner on the day the site was shared, with Piso already shown to every visitor (plan 027).

## Phase 0: Setup

What was asked, in the owner's words:

- "let's use this mage of piso instead data/img/Piso.jpg"
- "Piso should still be a persona of rizal because jopse rizal is the person in the 1 peso coin"
- "I also want when clicked it will flip in animation"

What I asked back, and the answers: where the picture came from ("it came from this website https://en.numista.com/138687"); how Piso should speak, with an example of each ("As Rizal, saying I"); whether the small speech mark stays on the coin ("Keep the speech mark").

### Behaviors

The picture (built, then held: see "The picture is held" below; these three are not on the site):

1. Given the chat on, then the round button shows the owner's picture of the 2018 one peso coin's front, cut round, sharp at 1x, 2x and 3x, hidden from screen readers, with the speech mark on its corner.
2. Given the chat open and empty, then one line says where the picture came from, linked to that page in a new tab, in place of the first picture's photographer and license line.
3. Given the repository, then the picture's record says where it came from, that no license was found and no permission asked, and what was changed, and a test keeps those statements there.

The voice:

4. Given any chat screen, then its first line says that Piso is an AI character that speaks as Rizal, that its answers are written by AI and not by Rizal, and that only a marked quote is Rizal's own.
5. Given an answer, then the speaker named beside it is "Piso, AI as Rizal", in either language, and never "Rizal".
6. Given the front page or the Talk page, then the line under "Talk to Piso" says the same three things.
7. Given the sample answer, then it is in the first person, and it still begins by saying it is a sample.
8. Given Tagalog, then no line can be read as "the answers are Rizal's own words".

The flip:

9. Given a press on the round button that opens the chat, then the coin turns once about its upright axis in 360ms, edge on at the middle and back to the same face, never mirrored, and the window opens when the turn has ended.
10. Given a second press during the flip, then nothing more starts.
11. Given the small window open on a wider screen, when the button is pressed to close it, then the coin flips and the window closes without waiting.
12. Given a reader who asked their device for reduced motion, or a browser that cannot animate, then there is no flip and the window opens at once.
13. Given the close button or Escape, then nothing flips.

### Risks, and what I did about each

- A first-person sentence taken for Rizal's own. The label says who wrote the answers in so many words, on every chat screen, and tests hold its three statements in both languages. This is the product's first rule, and the owner chose this voice knowing the label is what keeps it.
- The picture's rights. Not established. I did not decide this for the owner and did not push the file: I asked, and the owner chose to hold the picture.
- The wait before the window. A third of a second, for everyone who has not asked for reduced motion. Without it a phone's sheet covers the coin at once and the flip is not seen.
- The flip breaking the press. The window's own tests (focus, one press to close, page changes) all run through the same press and pass.

## Phase 1: Document

This plan, D54 and D55, SPEC.md 4.2, docs/architecture.md, plan 018's note, tech debt 84, and the rollback entry "Plan 028".

## Phase 2: Plan

- [x] Tests first, seen failing: the wording in both languages, the speaker's name, the flip and the window's wait (and, for the held picture, its credit line and its record)
- [x] The strings in en.ts and tl.ts (four changed in each)
- [x] The flip, and the window waiting for it
- [x] A look at the button, the flip frame by frame, and the chat, in Chromium and WebKit
- [x] The whole browser suite on the Turbopack dev server
- [x] The owner approves the Tagalog: on 2026-12-30 the owner answered "Approve all five" to the five drafts shown in full (four are in this plan; the fifth was the held picture's credit)
- [x] The owner decides about the picture's rights: "Hold the picture"
- [ ] An independent review (not done)
- [ ] The owner looks at it on a real phone

## Phase 3: Implement

### Red

19 unit tests failed before any change to the app, and the new flip.test.ts could not load its file: the label and the lines of the two pages (old wording), the speaker's name in six tests of the conversation, the credit link, the keyboard's order, "are all translated" (the license's name was still there), the picture's record (no Numista address), and three of the four tests of the window's wait ("expected [] to have a length of 1": nothing flipped).

### Green

79 files, 931 unit tests pass; typecheck and lint clean.

The whole browser suite on the Turbopack dev server, the way GitHub runs it: 135 passed, 79 skipped, none failed, with every opening of the chat now going through the flip. No layout baseline changed. Then one browser test of the flip itself was added and run 8 times, all passing: one animation of 360ms on the coin with the four turns, the sheet open no sooner than 340ms after it began, the coin left with no transform, and no animation at all with reduced motion. (My first three tries at that test failed for a reason in the test: it watched an element that does not exist yet when the script starts.)

### The picture is held

The first build of this plan had all three parts, and it passed: 931 unit tests and 135 browser tests. Then I asked the owner about the picture's rights before pushing anything, and the owner chose to hold it. The branch that is pushed was made again from main without the picture, so the file was never in the public repository, not even in an earlier commit. What was built for the picture (the renders at 1.4, 3.9 and 6.8 kB, a script that only sizes and cuts round, the credit line "Picture of the coin: Numista, N# 138687", the record of what is not known) is the local branch hold/piso-numista-picture.

### As built

- components/talk/flip.ts: the turn, with the browser's own animation API, found by the button's id. It answers null when there is nothing to wait for, so the window opens in the same moment as before in those cases.
- components/talk/TalkWindow.tsx: a press on the button asks for the flip; an opening press waits for it, a closing press does not.
- Four strings in each language: the line of the two pages, the chat's label, the speaker's name, and the sample answer's opening.
- Looked at in Chromium and WebKit at 390 by 844, 3x, with the held picture on the button: six frames of the flip in each browser show the coin narrowing to its edge and widening again with the face the right way round, the speech mark turning with it. The flip does not depend on which picture is on the button, and it was not photographed again with the first one.
- After the picture was taken out, everything was run again on what is pushed: 79 files, 931 unit tests pass (coverage 97.07, 93.71, 96.62, 98.05), typecheck and lint clean, and the whole browser suite on the Turbopack dev server passed 136 with 79 skipped, the new test of the flip among them. No layout baseline changed.

## Phase 4: Review

Self review: no string says or implies that a generated sentence is Rizal's own; the speaker label names Piso and AI; the sample still calls itself a sample first; nothing of the held picture is in what is pushed (searched for its address and its file). No independent review was done.

Not checked by anyone: a real phone, a screen reader heard by a person, a native speaker's read of the Tagalog, and the two rules of D52.

## Phase 5: Retrospective

Written before the merge, with GitHub's six checks green on the pull request.

- What went well: asking about the picture's rights before pushing, not after. The repository is public, so a push would have published the file whatever was decided later. Because the question came first, holding the picture cost one rebuild of the branch and nothing had to be taken back.
- What went well: the three questions were asked together with an example of each voice, so "persona of Rizal" became one clear choice and not a guess.
- What I got wrong: I built the picture into the same commit as the voice and the flip before knowing whether it could ship. Three parts with three different risks should have been three commits from the start; taking one out by hand was slower than it needed to be.
- What I got wrong: the first three tries at the browser test of the flip failed for a reason in the test (it watched an element that did not exist yet), and the number it printed looked like a real result. A check that the moment of opening was seen at all is in the test now.
- What changed direction: D51 said Piso never speaks as Rizal, and the same day D54 says it does. The label, the quote check and the tests were built for the stricter reading first, which is why turning the voice was four strings and not a redesign.
- Still open, in tech debt 84: the held picture, the third of a second before the window for keyboard and screen reader users, no independent review, no real phone, no native speaker.

