# Plan 026: the chat's character is Piso, a talking one peso coin

Status: built, reviewed (the drawing; not the photograph) and pushed to pull request 37, not merged, 2026-12-30. Decisions D51 and D52 (the picture became a photograph of the real coin the same day: see "The photograph" at the end). Built on the branch of plan 023 (pull request 37), before the chat was merged or shown to anyone.

## Phase 0: Setup

### Why

The owner, on seeing the hidden chat button: "can the logo of the chat bubble be the 1 peso coin? I think it is very witty to use that image", then "let's name the chatbot Piso too", "so it is like a talking 1 peso coin". Rizal's face is on the one peso coin, so every Filipino already carries the chat's character in a pocket.

The owner's three choices (asked 2026-12-30, each the recommended one): Piso speaks as itself; a drawn coin character; rename to Piso.

### What changes

- The round button shows a drawn silver coin: a profile like Rizal's, a 1, and a small speech mark by the mouth. It replaces the speech mark on navy.
- The chat's character is Piso. The speaker's name before each answer is "Piso, AI guide". The line at the top of every chat screen says that Piso is an AI guide and not Rizal, that its answers are its own words, and that only a marked quote is Rizal's.
- The window, the Talk page, the front page's band and the browser tab say "Talk to Piso". The menu entry stays "Talk".
- The words that said "his life" say "Rizal's life": with a coin speaking, "his" no longer has anyone to point at.
- The front page's band and the Talk page (seen by every visitor, chat on or off) describe Piso in place of "an AI character answers as Rizal".

### What does not change

The button's place and size, the window, the switch, the stand-in's answer (it never spoke as Rizal), the quote check, the limits. The picture is drawn only inside the files that are fetched with the chat, so a visitor with the chat off downloads nothing new.

### Behaviors

1. Given the chat on, when a page with the button is open, then the button shows the coin (a picture, hidden from screen readers) and is named "Talk to Piso" ("Kausapin si Piso" in Tagalog).
2. Given any chat screen, then its top line says that Piso is an AI guide and not Rizal, in the language chosen.
3. Given an answer, then the name before it is "Piso, AI guide", and no interface string names Rizal as the speaker.
4. Given the Talk page or the front page, chat on or off, then the band's title is "Talk to Piso" and the line under it says Piso is an AI guide whose words are its own, never Rizal's.
5. Given the Talk page, then the browser's tab says "Talk to Piso | RizalAI".
6. Given either theme, then the coin is told from what is behind it at 3 to 1 or more: by its rim on paper and on the strip above the foot menu, by its face on a navy band and on the dark page. The focus ring is as it was.
7. Given the chat off, then no file of the chat is asked for, as before.

### The picture and the central bank's rule

BSP Circular 829 (2014), as published on numismatics.ph: section 10 forbids making or using "any object whatsoever bearing the likeness or similitude as to design, color or the inscription thereon of any legal tender Philippine currency coin or any part thereof, in metal form" without the Governor's authority; section 11 allows authority "strictly for numismatic, educational, historical and other purposes". The text does not say whether a picture on a screen is covered. This is a reading of the text, not legal advice. The owner chose a drawing of our own: a coin anyone in the Philippines will recognize, with no inscription, seal or date of the real one, and not traced from it.

## Phase 1: Document

DECISIONS.md D51. SPEC.md 4.2 (the first item and the first rule). Plan 018: a line under "Persona". docs/rollback.md, "Plan 026".

## Phase 2: Plan

- [x] Tests first, seen failing: the names in the unit and browser tests; the label and the speaker never name Rizal as the one speaking; the button draws the coin; the coin's colors hold their contrast
- [x] The strings in en.ts and tl.ts (six changed, one key renamed)
- [x] The coin, in the files fetched with the chat
- [x] The whole suite on the Turbopack dev server
- [x] A look at it in both themes and both languages
- [x] An independent review, and its fixes (Phase 4)
- [x] The owner approves the Tagalog: on 2026-12-30 the owner answered "approve" to the report on the photograph, which listed the 29 chat strings in pull request 37's table, the credit line among them, as waiting for approval
- [ ] The owner looks at Piso on the phone

## Phase 3: Implement

### Red first

- Unit, with the tests changed to expect Piso and the code still saying Rizal: 71 failed of 903, in 12 files (the button's and the window's name, the speaker, the label, the tab title, the front page's band, and the two new tests: the wording test and the coin on the button).
- The coin's colors: eight contrast requirements added before the color tokens existed, all failing in both schemes.
- Browser: after the strings changed, 2 failed of 131 on names I had missed in the tests ("rizal answered" for "piso answered"); corrected, and all pass.

### Green

- 77 files, 915 unit tests pass (coverage 97.01, 93.55, 96.59, 98.01); typecheck and lint clean. The whole browser suite on the Turbopack dev server: 131 passed, 79 skipped, none failed.
- I looked at the button on /works and over the navy band of /life, at 390 by 844 with touch and at 1280 by 800, in English light and Tagalog dark, and at the open window: the coin reads as a coin with a profile at 56px on paper and on navy, and there is no error in the console. The Talk page's tab says "Talk to Piso | RizalAI".

### As built

- components/talk/PisoCoin.tsx: the drawing, an SVG of about one kilobyte, in the files fetched with the chat. The round button is now the coin itself: the coin's rim is its edge, so the button lost its navy fill, its ink border and its inner gold line. The focus ring kept its two tones.
- Colors: the project allows no color written in a component (lib/theme/no-hardcoded-colors.test.ts), so the coin's seven silvers are tokens in app/globals.css (--coin and six more), the same in both schemes, and declared in the dark sets too because the token test asks for that. This is the one part every visitor downloads: seven lines of the stylesheet, three times.
- Strings: talkTitle, talkAbout, talkLabel, talkEmpty and talkBoxHint changed; talkRizal became talkPiso ("Piso, AI guide"). In the conversation's markup the speaker's mark is data-says="piso".
- The stand-in's sample answer did not change: it never spoke as Rizal.

### Scope check

One thing more than planned: the color tokens, because the project's rule required them. One thing asked about and left out: Piso's picture beside each answer and on the Talk page. The coin is on the button only.

### An obstacle worth knowing

The dev server stopped starting in the middle of this ("EMFILE: too many open files, watch"): other work on the same machine had used up the system's file watchers. Starting it with WATCHPACK_POLLING=true, which watches by polling, worked.

## Phase 4: Review

Self review: no file under apps/web, and neither SPEC.md nor README.md, still describes the chat as Rizal speaking (searched); the history in DECISIONS.md and the older plans is left as written.

An independent review, 2026-12-30: one AI reader who had not seen the build, given the two commits. It read the strings in both languages and rendered the coin by itself in Chromium and WebKit at 56, 44 and 240px, on paper, desk, navy and dark, and with forced colors. Verdict: no blocker.

Found right: no English string says or implies the reader talks to Rizal; the stand-in's answer is in the third person; the coin is the same in both engines, reads as a coin with a man's profile at 56px, keeps every fill in forced colors, has no text, seal or date, and is "a sober flat portrait, not a caricature"; the focus ring is navy, gold, navy; the new tests fail if the speaker is renamed to Rizal or the coin is removed.

Fixed, tests first:
- Tagalog: "hindi si Rizal. Sarili niyang salita ang mga sagot niya" could be read as "the answers are Rizal's own words", since "niya" is "its" and "his" alike. Both lines now name Piso: "Sariling salita ni Piso ang mga sagot". The i18n test failed before the change.
- The line every visitor reads said Piso's answers are "never Rizal's", which is not exact, since an answer can hold a marked quote. It now ends "apart from quotes it marks as his" ("maliban sa mga siping may marka").
- Tagalog used three orders for "AI guide"; it is "gabay na AI" everywhere, and "mga akda" in both places.
- D51: two sentences said more than is true (that a drawing "keeps clear of the question", and that no generated sentence in Rizal's voice exists, which holds for the chat only). Corrected in place before any merge: the decision itself did not change.
- The coin had no test of what it draws: the button's test now asks for each part by its token, and for no text in it.
- Two labels in a browser test and one comment still said "rizal".

Left, in tech debt 82: the speech mark by the portrait's mouth (the owner's call), two contrasts inside the portrait under 3 to 1, the coin being on the button only, plan 018's wording, and that no native speaker has read the Tagalog.

Not checked by anyone: a real phone, a screen reader heard by a person, a native speaker's ear, and the law.

## The photograph (D52, 2026-12-30)

The owner, on seeing the drawn coin in the pull request: "I want the actual picture of the 1 peso coin". This part replaces the drawing. Everything else in the plan stands.

### Behaviors

8. Given the chat on, then the round button shows a photograph of the real one peso coin's front, sharp on 1x, 2x and 3x screens, hidden from screen readers, and the button is still named "Talk to Piso". A small speech mark of our own is on the button's corner, off the portrait.
9. Given the chat off, then no file of the photograph is asked for.
10. Given the chat open and empty, then a line credits the photographer by name, says the picture was cropped and brightened, and links to the picture's page and to its license, each in a new tab. With the first question the line goes, with the hint above it.
11. Given a small phone with its keyboard up, then the line that says Piso is an AI guide is still whole: the credit takes no room from it.
12. Given either theme, then the coin is told from what is behind it at 3 to 1 or more, and the color that is tested is the photograph's own average, measured by the script.
13. Given the repository, then the photograph's source, photographer, license and changes are recorded, the downloaded file is kept, and a render that was edited by hand or is stale fails a test.

### The picture

- Wikimedia Commons, "Philngc1pisoobv.jpg": the New Generation Currency one peso, dated 2017, scanned by John Alan Elson in 2018, CC BY-SA 4.0. Of the photographs of this coin on Commons it is the sharpest of the current design. An older coin with Rizal in profile is there too (in the public domain, small and yellowed); the current coin is the one in a student's pocket. The record is apps/web/public/piso/SOURCE.md.
- CC BY-SA 4.0 asks for three things. A credit with a way to the picture and the license: behavior 10. The changes named: "cropped and brightened". Share alike: the three rendered files are under the same license (the picture files only, not the app).
- apps/web/scripts/render-piso.cjs trims the scan to the coin, brings it to a square (the scan is 1.5 percent wider than tall and the coin is round), brightens it (the scan is darker than the coin is in the hand), cuts it round and writes 56, 112 and 168px WebP files: 1.3, 3.8 and 7.4 kilobytes. Nothing is redrawn.
- The central bank's rule and the law on works of the government are in D52, with what is not known. They are the owner's risk to take, and the owner took it knowing the drawing was the cautious choice.

### Red first

Eight unit tests failed before any of it existed: the five of the new lib/theme/piso.test.ts (no source record, no script, no renders, no checksums), the button's picture, the credit line, and the two new strings.

Then the first place I put the credit was wrong, and the browser tests said so. Under the chat's label it failed three of 131: on a 375 by 667 phone in Tagalog with the keyboard up, the label "Piso is an AI guide" was pushed partly out of view, which plan 023 forbids; and the keyboard's order had two new stops. The credit moved to the chat's opening screen, under the hint, where there is room and where it leaves with the first question.

### Green

78 files, 915 unit tests pass (coverage 97.01, 93.35, 96.59, 98.01); typecheck and lint clean. The whole browser suite on the Turbopack dev server: 131 passed, 79 skipped, none failed. A browser test now also checks that the photograph arrives and fills the button's 56px, that only one file is fetched, and that with the chat off none is.

I looked at it at 390 by 844 with touch and at 1280 by 800, in English light and Tagalog dark, on paper and over a navy band, and close up at 3x in Chromium and WebKit: both fetch the 168px file, the coin is sharp, "1 PISO" and the portrait can be made out, and there is no error in the console.

### As built

- components/talk/PisoCoin.tsx is now an img with three sources and a small SVG speech mark at the button's corner. The drawn portrait is gone, and with it five of the seven --coin color tokens. --coin is now the photograph's average silver; lib/theme/piso.test.ts fails if the token and the file part ways.
- components/talk/Conversation.tsx: the credit line, in the opening screen. Two new strings, talkCoinCredit and talkCoinLicense (the license's name is the same in every language).
- The speech mark answers the first review's question about the mark by the portrait's mouth: it is on the rim now.

### Not done, not checked

No independent review of this part. Not checked: a real phone, a screen reader heard by a person, the Tagalog of the credit by a native speaker, and the two rules in D52 by a lawyer. The credit is seen only while the conversation is empty, and not in a window under 24rem tall: a credits page that is always there would be the fuller answer (tech debt 82).

## Phase 5: Retrospective

- What went well: the character was one decision with three questions, asked together, and the rename touched strings and tests only, because plan 023 had kept every word out of the components.
- What went well: the photograph has a record. The source file, its license, the script and the checksums are in the repository, and a test fails if a render is edited by hand, so the credit the license asks for cannot drift from the picture.
- What I got wrong: I recommended the drawing and built it carefully, and the owner wanted the real coin. A picture of each, side by side, before building either would have cost ten minutes and saved a build and a review.
- What I got wrong: the first place for the credit line. I put it under the chat's label without measuring a small phone with its keyboard up, and three browser tests said the label no longer fit. The tests from plan 023 did their work.
- What the review caught that I had not: a Tagalog line that could be read as "the answers are Rizal's own words". For a product whose first rule is no invented Rizal, that was the finding that mattered most.
- Still open: no independent review of the photograph, no real phone, no native speaker, and the two rules in D52, which are the owner's to weigh. Tech debt 82 holds them.
