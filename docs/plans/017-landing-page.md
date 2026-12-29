# Plan 017: the landing page

Workflow phases 0 to 5. Status: built, waiting on the owner to see the preview and approve the Tagalog. Opened 2026-12-27. No new decision entry: nothing here amends one.

Scope: a front door for a first-time visitor. Today the home address opens the table of contents with no word about what RizalAI is, and the app is shared publicly on 2026-12-30. The owner pictured "a modern / old Filipino style landing page" with Rizal's works shown as books with their actual covers, previews, and a biography, and then chose the small version of each for the launch (agreed 2026-12-27, question by question):

- The page's one job is to get a visitor into lesson 1.
- A small version by 2026-12-30, the fuller one after launch.
- First-time visitors see it at the home address; a learner who has started goes straight to the contents and can still open it from a link.
- El Filibusterismo is shown and marked as coming later.
- The preview is a taste of lesson 1: its first lines, playable.
- Rizal's life is five dated moments.
- The look is today's navy and gold book, laid out like a title page. No new ornament.
- The covers are the real ones, as they are.
- Top of the page: the name, one line and the start button. Start goes straight into the lesson.
- Tagalog: drafted here, approved by the owner in one list. Only approved wording goes live; the rest shows in English.

Not in scope (the fuller version, after launch): passages of the real novels, a longer biography, Rizal's other works, a preview of the Fili, new ornament or patterns, redrawn covers, a link preview image for social posts.

## Phase 0: Setup

Behaviors:

1. Given a browser that has never started, when it opens the home address, then it sees the landing page: the name, one line saying what the app is, and a start link, all on screen at 375 x 667 without scrolling and with no sideways scroll.
2. Given the landing page, when the visitor taps start, then the next screen is the first line of the learner's next lesson (lesson 1 for someone new), and the lesson was fetched ahead so it opens without a spinner.
3. Given the visitor has tapped start, tapped "See all the chapters", or opened any lesson address, when they open the home address again, then they see the contents, and the landing page does not flash before it.
4. Given a learner from before the landing page existed (a chapter read, no mark stored), when they open the home address, then they are taken to the contents and remembered.
5. Given the landing page, then the Noli shows the image of its manuscript cover, "Berlin, 1887", two sentences on the novel, and the first three lines of lesson 1, each with a play button that plays its clip on the app's one audio element; the clip stops when the page is left.
6. Given the landing page, then it says in plain words that the lessons retell each scene in today's Tagalog and are not Rizal's own words.
7. Given the landing page, then the Fili shows a cover captioned as a later edition's, "Ghent, 1891", one line on the novel, and "Coming later", with no link.
8. Given the landing page, then Rizal's life is five dated moments in order (1861, 1887, 1891, 1892, 1896), each a fact checked against a source.
9. Given the API is slow or down, then the page still reads: the start link falls back to the home address and the preview lines are left out. Nothing shows an error.
10. Given the contents page, then a link "About RizalAI" at its foot opens the landing page at /about, where it always shows.
11. Given the interface is in Tagalog, then no English interface text is left on the page, and the English under each story line is left out, as in a lesson.
12. Given a book image, then its source is committed outside public/ with a record of where it came from, its license and exactly what it shows, one script cuts every served file, and a test fails if a served file no longer matches.
13. Given a window 1280px wide or more, then the navy header is a band across the whole window, the two novels sit side by side with covers 200px wide, the start link is on screen without scrolling, and nothing scrolls sideways. At 768px the page stays one column inside the framed card. (Added 2026-12-27 after the owner opened the preview on a PC and found the phone column in the middle of the screen odd; checked by e2e/desktop-landing.spec.ts.)
14. Given a window 1024px wide or more, then the header bar has a menu: Works, Life, Talk and Contact jump to those places on the page, and Quiz opens the contents, where each chapter ends in its questions. From 1280px the bar stays at the top of the window while the page scrolls. Narrower screens have no menu: the bar has no room. (Added 2026-12-27 at the owner's request; the names are the owner's.)
15. Given the landing page, then it does not say the app teaches Tagalog. The owner, 2026-12-27: "the app isnt about learning tagalog". The title was first "Meet José Rizal through his novels." (see 21) and the site's description says "The works and life of José Rizal, one short chapter at a time." SPEC.md and the README still describe a Tagalog course; changing them is part of the decision plan 018 asks for, not of this plan.
16. Given the landing page, then "Talk to Rizal" is shown as coming later, with no link, and says it will be an AI character whose words are not Rizal's own. It is not built; the draft is with plan 018.
17. Given the landing page, then a Contact section holds the feedback link.
18. Given any page with the header bar, then the wordmark and the logo mark are a link to the front page ("/about" from the contents, the top of the page on the front page itself). (The owner, 2026-12-27: clicking the logo did nothing.)
19. Given the contents page 1024px wide or more, then its header has the same menu, each entry leading to that place on the front page. The lesson itself keeps its own bar (close and progress): it is a reading view. (The owner: the tabs were gone after leaving the front page.)
20. Given the front page, when a section below the screen is scrolled to, then it slides into place once: the novels from the left and the right, the rest from below. The title's lines rise in when the page opens, a cover lifts under the pointer, a menu click scrolls smoothly, and the menu underlines the part being read. A reader who asked for reduced motion, a browser without the observer, and a browser without JavaScript get the whole page at once, with nothing hidden. (The owner asked for "more interaction and animation", sections "sliding in".)
21. The title is the owner's wording ("ng Pilipinas" and "of the Philippines" added at the owner's word on 2026-12-28): "Kilalanin ang pambansang bayani ng Pilipinas na si José Rizal.", in English "Meet the national hero of the Philippines, José Rizal."
22. The front page is the home address for everyone, and the contents are at /chapters. (The owner, 2026-12-27: "the landing page should not be /about it should be the default". This replaces behaviors 3, 4 and 10: there is no visit mark any more, a returning learner sees the front page with "Continue reading", and /about leads to the home address.) Every link that meant "the contents" now points at /chapters: closing a lesson or practice, the end of a lesson, "See all the chapters", Quiz.
23. Given the front page, when a section leaves the screen and is scrolled back to, in either direction, then it slides in again, from above when the reader is scrolling up. (The owner: "when I scroll up there should be also animations".)
24. Given the front page, then it is a stack of bands across the window, each with its own background: the title on navy with Rizal's photograph behind it, the novels on paper, his life on the darker paper with the calado pattern, talking to Rizal on navy, contact on the desk color. The title is the page's only h1 and starts at the column's left edge from 1024px. (The owner: the first section had large side margins, "it should use H1 then maybe add a background image", and each section should differ "so the site will not looks simple".) The photograph is the public domain one the plate is made from (public/rizal/SOURCE.md), in grey, 35 kB.
25. Given the Noli, then its cover is a button that plays the first line of lesson 1, and the line is printed beside it. The list of three lines is gone. (The owner did not like the list and suggested playing on hover. Sound on hover was not built: browsers refuse sound before a click, phones have no hover, and sound that starts unasked is a barrier. The cover lifts on hover and plays on a click or a tap. Replaces the three lines of behavior 5.)
26. The theme button shows the mode you are in: the eight-ray sun of the Philippine flag in light, a moon in dark. (The owner, 2026-12-27. Before, it showed the mode it switched to.)

Dependencies: none on the API or the contracts. The page reads the tree and lesson 1 through the client the app already has.

Facts checked (2026-12-27), all against Wikipedia's articles on José Rizal, Noli Me Tángere and El filibusterismo; Britannica and nhcp.gov.ph refused automated reading, so there is no second source:

- "José Mercado was born on June 19, 1861, in Calamba, Laguna."
- Noli Me Tángere: publisher "Berliner Buchdruckerei-Aktiengesellschaft, Berlin", publication date 1887.
- El filibusterismo: "first published in 1891 in Ghent", publisher "F. Meyer van Loo Press, Ghent".
- "On July 6, 1892, a few days after establishing the secret society La Liga Filipina within Manila, Rizal was arrested" and banished to Dapitan in Mindanao; "After four years in exile, Rizal left Dapitan".
- Died December 30, 1896, aged 35, at Bagumbayan, Manila; executed by firing squad.
- Not confirmed, so not said on the page: that Rizal drew the Noli's cover himself. The page says only what the image is.
- From the novels themselves: Ibarra returns after seven years in Europe (Noli, chapter 2); the Fili's story begins thirteen years after the Noli's.

The images (brand/books/SOURCE.md has the full record):

- The Noli: Commons "Noli Me Tangere.jpg", public domain, a 282 x 450 greyscale photograph that Wikipedia captions "The original front cover of the book manuscript". It is small: on a 3x phone it is shown slightly soft.
- The Fili: the first edition's cover is not on Commons, and the file Wikipedia shows is a modern facsimile's cover from a shop listing. The page first showed the 1891 title page as the 1961 centennial edition reproduced it. On 2026-12-27 the owner supplied a cover picture (slanted title, open book, quill, dagger) and asked for it instead. It is not the 1891 cover: an archive describes a cover with the same drawings as a 1975 Philippine edition's. Its source and rights are not confirmed. The caption says "A later edition's cover"; SOURCE.md says all of this plainly.

## Phase 1: Document

This plan. Tech debt 57 to 60. Rollback: docs/rollback.md, "Plan 017".

## Phase 2: Plan

- [x] Tests first: the visit mark (5), the landing page (11), the home address (5), the book images (7). All failing before any code (see Phase 3).
- [x] The two sources, scripts/render-books.cjs, the four served files and their checksums
- [x] lib/visit.ts and the inline script; the CSS rule that hides the landing page from a returning learner before the app starts
- [x] The strings, in en.ts and tl.ts (Tagalog is a draft)
- [x] components/landing/Landing.tsx; the header shared with home (components/BrandHeader.tsx)
- [x] The home address chooses; /about; a lesson page marks the visit; the link at the foot of the contents
- [x] Service worker cache v10
- [x] The browser test (e2e/landing.spec.ts); every other browser test starts as a returning learner
- [x] The home layout baseline (01-tree), from the GitHub runner: the link at the foot of the contents moves it (two runs: the boxes, then the screenshot)
- [x] Second round, after the owner tried the preview (behaviors 13 to 26): the front page is the home address and the contents move to /chapters; the visit mark and its script are removed; the menu, the logo link, the bands, the hero photograph, the scroll transitions, the cover as the play button, the sun and moon theme button. Tests first for each, except as said in Phase 3. Service worker cache v11.
- [x] The contents layout baseline again, from the GitHub runner (the wordmark link, the hidden menu, the mark's link)
- [x] The owner approves the Tagalog, or the unapproved strings go back to English before the merge (approved by the owner's word to merge, 2026-12-29, after being told that merging counts as approval)
- [ ] The owner sees the preview on a phone

## Phase 3: Implement

Red first. Before any code the four new test files were run: three could not be imported (the modules did not exist) and the image tests failed seven of seven ("no such file" for each render and for CHECKSUMS.md). After the code: 416 unit tests pass, lint and the type check are clean.

Not red first, said plainly: the browser test was written after the page, and four older tests that render the home page were changed to start as a returning learner (they describe the contents page, which a first visit no longer shows).

How it worked at first (the second and third points were reversed by the second round, below):

- The server cannot know who has been here before, so it always sends the landing page at the home address. That is also the fastest first paint for the visitor the page is for.
- A mark in localStorage (`rizalai.visited`) says a browser is past the landing page. It is set by the start link, by "See all the chapters", and by opening any lesson. A one-line script in the head puts the mark on `<html>` before the first paint, and one CSS rule keeps the landing page out of sight for a marked browser until the contents replace it.
- The landing page asks for the tree and for lesson 1 with the same cache keys as the contents and lesson pages, so a tap on start finds the lesson already there.
- The images are resized and saved as JPEG, no more. The book around each (a hinge line and a printed shadow) is drawn in CSS.

What changed while building:

- The Fili's cover. The owner was told the first edition "has a plain cover of printed words only" and chose "the real covers as they are". No image of that cover that is free to use was found; the title page stands in, and the caption says title page. Later the same day the owner supplied a cover picture of a later edition and it replaced the title page; the caption says so.
- The Noli's image is the manuscript's cover, not a printed first edition's, and is captioned so.
- The link back to the landing page sits under the feedback link, not beside it: an existing test holds the AI voices note directly above the feedback link.

The second round (2026-12-27 and 28), after the owner tried the preview:

- The owner said "the landing page should not be /about it should be the deault". The visit mark, its script and its CSS rule are deleted. The front page is at the home address for everyone, the contents are at /chapters, and /about redirects home. This reverses grilling answer "new visitors only", at the owner's word.
- The page is five bands across the window, each with its own background, with the title as the h1 over Rizal's photograph (the public domain portrait the plate is made from, grey, 35 kB as JPEG after a PNG render came out at 250 kB or more).
- Sections slide in on scroll in both directions (components/motion/Reveal.tsx, an IntersectionObserver). With reduced motion, or without the observer, nothing is ever hidden.
- The list of first lines is gone. The Noli's cover is a button that plays the first line. The owner suggested sound on hover; it was not built, because browsers block sound before a click, phones have no hover, and unasked sound is a barrier for screen reader users.
- The logo mark first shared the wordmark's link through an invisible strip. The layout gate paints every pseudo-element white, so its picture lost the mark. The mark is now its own link, hidden from screen readers and the tab order.
- After the round: 425 unit tests pass, the type check and lint are clean, the production build succeeds, and all six checks pass on GitHub.

Not red first in the second round, said plainly: two changes to Landing.tsx were made by script before their tests were updated, a formatter run then broke the scripts' later replacements (12 unit failures and a type error), and the file was rewritten whole.

Skipped, and why:

- Nothing else. The 01-tree layout baseline failed on the first two pushes, as expected, until the runner's own files were committed.
- Safari on a real iPhone: no such device here. It is the owner's step.
- A layout baseline for the landing page itself: not added. The page is new and still waiting on the owner's eye; a baseline now would pin a draft (tech debt 60).

## Phase 4: Review

Open: the owner's look at the preview and the Tagalog list. Security: the page adds no input, no new request and no stored value (the visit mark is gone). Performance: the landing page's own content is in the first response; the five images total 295 kB, and a phone loads one size of each cover and the 35 kB photograph. The scroll transitions use transform and opacity only. Feature flag: none; the rollback is the revert.

Knowledge share: the comment at the top of components/landing/Landing.tsx explains the frontend choices for a reader who knows Python better, and the pull request repeats them.

## Phase 5: Retrospective

Written 2026-12-28, before the merge, so the pull request is complete when the owner approves. One line is added after the merge if production shows anything new.

What went well:

- Tests for the book images, the strings and the reduced motion path caught real mistakes before a browser did (a 250 kB hero image, a cover that remounted when its button appeared).
- The preview link let the owner react within hours, and each reaction became a numbered behavior with the owner's words beside it.

What went wrong:

- The first design answered the question "who sees the landing page" with a browser mark. The owner expected a front page at the home address, as on any site. The mark, its script, its CSS rule and their tests were deleted. A sketch of the addresses, shown before building, would have caught it.
- The headline said "learn Tagalog" in spirit when the owner's product had already moved to "learn about Rizal". The spec still describes a Tagalog course; plan 018 carries that change.
- The layout baseline needed three rounds on GitHub in the second round, one of them because of a real defect (the strip over the mark) that only the gate's picture showed.
- Scripted edits to a file a formatter had just rewritten failed quietly. Rule kept since: format first, then edit, and run the tests between.

Still owed after the merge: Safari on a real iPhone (issue #3), a layout baseline for the landing page once the owner is happy with it (tech debt 60), and the Fili cover's source and rights (tech debt 58).
