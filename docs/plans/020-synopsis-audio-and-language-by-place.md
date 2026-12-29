# Plan 020: the covers play a synopsis, and the first visit takes its language from the place

Status: merged 2026-12-29 on the owner's word ("merge both"), PR #33; live the same day.

Two requests from the owner on 2026-12-29, after the front page went live:

- "in the novels section the audio should be the preview or synopsis of the novel and not a line of a character in the novel", then "also mention when did jose rizal written that novel".
- "can the site detect the location of the iser so it will set the defauult language base on that like of in philippines then the default is tagalog".

(A third request of the same day, real pages for the menu items, is plan 021.)

## Phase 0: Setup

### Settled with the owner, 2026-12-29

- The Noli's audio: a synopsis of about 20 seconds, the drafted text, read by the narrator's voice.
- The Fili's cover plays a synopsis too, with no word of who Simoun is.
- One clip per novel, in Tagalog. With the site in English the same clip plays beside the English text, and the button says the audio is in Tagalog.
- The first line of chapter 1 is no longer printed beside the Noli's cover.

### Behaviors

1. Given the front page, when the visitor presses a novel's cover, then a synopsis of that novel plays, in the narrator's voice. Nothing plays on hover.
2. Given either synopsis, then it says the year the novel was published (1887, 1891), and the printed text beside the cover says the same words.
3. Given the site in English, then the button is named "Listen to the synopsis (in Tagalog)" and the printed synopsis is in English.
4. Given the API is down, then both covers still play: the clips are the site's own files.
5. Given the clips, then each is leveled and labeled "AI-generated speech" like the lesson clips, and matches a recorded checksum.
6. Given a first visit from the Philippines with no language chosen, when the page opens, then the interface is in Tagalog before the first paint.
7. Given a first visit from anywhere else, or from a browser that cannot say where it is, then the interface is in English.
8. Given a visitor who has chosen a language, then that choice wins everywhere, and survives a reload.
9. Given the default by place, then nothing is stored for it and no request is made to find the place.

### Design

- The words live in apps/web/brand/audio/synopsis.json. The Tagalog interface strings are the same words (a test holds them equal), and scripts/render-synopsis.py reads the same file, so the audio and the print cannot drift apart. The year is printed in digits and spoken from Tagalog words, because the voice model reads digits badly.
- The clips are rendered once on the VPS with the API's own engine and encoder (the narrator's reference clip, -16 LUFS, the label), and committed under apps/web/public/audio. They are served by the site, not by the API. That differs from the lesson clips (D44, served from the API image), on purpose: they belong to a page of the site, they must play when the API is down, and they are not lesson content with a place in the casting file. Raised here as a choice; D49 records it.
- "When Rizal wrote it" is given as the year of publication. The Noli was written between 1884 and early 1887; one year the reader can check on the title page is the safer statement.
- Place: the browser's own timezone. The whole of the Philippines keeps Asia/Manila and no other country does. The alternative, the visitor's address looked up on the server (Vercel's country header), needs code on the request path and tells the server where each visitor is; the timezone needs neither. It is wrong for a Filipino abroad (English, one tap to change) and for a foreigner in the Philippines (Tagalog, one tap to change).
- The inline script that already applies a stored language before the first paint now also applies the default by place. The server still renders English; a visitor in the Philippines sees the Tagalog words as the page hydrates, as a stored Tagalog choice always has.

### Dependencies

None on the API. The render environment (apps/api/requirements-render.txt) to make the clips.

## Phase 1: Document

D49 in DECISIONS.md (amends D43 and D44). SPEC.md 6.1.1. Tech debt 63. Rollback: docs/rollback.md, "Plan 020".

## Phase 2: Plan

- [x] Tests first: the covers play the synopsis clips (4 failing), the words and the clips (a missing file), the default by place (2 failing)
- [x] The texts, the render script, the strings in en.ts and tl.ts
- [x] The page: both covers play; the first line and its request are gone
- [x] The inline script and the store's default by place
- [x] The two clips rendered, checked and committed with checksums (24.7 and 22.6 seconds; a speech-to-text model heard every word, the years included)
- [ ] The owner hears both clips
- [x] The owner approves the new Tagalog (by the owner's word to merge, 2026-12-29)

## Phase 3: Implement

Red first: the four page tests failed on the missing button and text; the clip tests failed on the missing checksum file; two of the place tests failed (Tagalog in Asia/Manila, and the default after another tab clears the choice). The other place tests passed before the code, since English was already the answer everywhere.

One older test moved: "leaves no English interface text in Tagalog" waited for lesson 1's first line, which the page no longer prints; it waits for the synopsis now.

After the code: web unit tests, the type check, lint and the production build are clean, and the browser tests pass locally, two new ones among them (a first visit with the browser's timezone set to Asia/Manila, and one set to America/New_York).

Skipped, and why:

- The owner's ear on the two clips: only the owner can give it. The preview plays them.
- Safari on a real iPhone.
- A real visitor in the Philippines: the browser tests set the timezone, which is the same signal.

## Phase 4: Review

Security and privacy: the place is the browser's own timezone, read on the device and sent nowhere new (the API already receives it for the streak). Performance: the clips are about 0.4 MB each and load only when a cover is pressed; the page makes one request fewer than before (lesson 1 is no longer fetched for its first line). Feature flag: none; the rollback is the revert.

## Phase 5: Retrospective

Written 2026-12-29, after the merge.

- Went well: the clips are files of the site's own, so the covers never wait on the API, and a speech-to-text pass caught nothing wrong in either clip, years included.
- Went badly: the first push failed on GitHub because the two MP3 files were ignored by git. A new kind of file needs a look at .gitignore before the first push.
- Still open: the owner has not said they heard the clips; the box above stays unticked. The language default was tested by setting the browser's timezone, never by a real visitor in the Philippines.

