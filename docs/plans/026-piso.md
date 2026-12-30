# Plan 026: the chat's character is Piso, a talking one peso coin

Status: in build, 2026-12-30. Decision D51. Built on the branch of plan 023 (pull request 37), before the chat was merged or shown to anyone.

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
6. Given either theme, on paper and on a navy band, then the coin is told from what is behind it (its face against the background at 3 to 1 or more), and the focus ring is as it was.
7. Given the chat off, then no file of the chat is asked for, as before.

### The picture and the central bank's rule

BSP Circular 829 (2014), as published on numismatics.ph: section 10 forbids making or using "any object whatsoever bearing the likeness or similitude as to design, color or the inscription thereon of any legal tender Philippine currency coin or any part thereof, in metal form" without the Governor's authority; section 11 allows authority "strictly for numismatic, educational, historical and other purposes". The text does not say whether a picture on a screen is covered. This is a reading of the text, not legal advice. The owner chose a drawing of our own: a coin anyone in the Philippines will recognize, with no inscription, seal or date of the real one, and not traced from it.

## Phase 1: Document

DECISIONS.md D51. SPEC.md 4.2 (the first item and the first rule). Plan 018: a line under "Persona". docs/rollback.md, "Plan 026".

## Phase 2: Plan

- [ ] Tests first, seen failing: the names in the unit and browser tests; the label and the speaker never name Rizal as the one speaking; the button draws the coin
- [ ] The strings in en.ts and tl.ts (seven changed, one key renamed)
- [ ] The coin, in the files fetched with the chat
- [ ] The whole suite on the Turbopack dev server
- [ ] A look at it in both themes and both languages
- [ ] An independent review
- [ ] The owner approves the Tagalog
- [ ] The owner looks at Piso on the phone
