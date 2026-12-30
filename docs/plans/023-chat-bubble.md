# Plan 023: the chat button and the chat window, hidden, on a stand-in

Status: built, reviewed and pushed as pull request 37, hidden behind the test link, not merged (2026-12-30). The chat's character became Piso in plan 026. The owner approved D50 and the new SPEC.md 4.2 on 2026-12-29 ("yes, approve both"), which plan 018 asked for before any chat code (phase E, first box).

The owner, 2026-12-29: "while we waiting can we work on other tasks? like adding a chat bubble for the jose rizal chatbot". Asked four questions the same day, the owner chose:

- Build it, keep it hidden: the button and the chat window now, on a stand-in for the chatbot; off on the live site; on when the chatbot works.
- A chat window over the page: a sheet from the bottom on a phone, a small window in the corner on a PC. The Talk page shows the same chat at full size.
- Bottom right, lifted above the start button and the foot menu.
- On all pages except inside a lesson.

## Phase 0: Setup

### What exists, read before planning

Seven readers mapped the web app first (read only), and three critics then built this plan as throwaway prototypes and tried to break it (mechanics, accessibility, phones). What matters:

- The web app has no switch of any kind, no lazy loading, no error boundary, no text field, and one overlay (the word sheet in a lesson).
- The seven pages are static. Reading the address with useSearchParams on them stops the production build, so the test link is read in the browser, after the page loads.
- The layout gate (e2e/layout.spec.ts) records every element in the page. Off must mean no element at all. The prototype met that: with the chat off the seven pages were equal to today's, element for element, and still static.
- Measured on the running app: the foot menu is 69px tall in one row, 113px in two (English at 320 and 375px, Tagalog at 375 and 390px) and 157px in three (Tagalog at 320px). On the contents page a phone's lowest 152px or more are the start bar and the foot menu, edge to edge. /life ends with a full-width start button 48px above the foot menu. /talk, /quiz and /contact are one screen tall on a phone.
- So no corner of a phone's screen is free, and a button fixed to the window's corner would lie on the start button, the foot menu or a page's last button. The start bar's own way works: an element in the page's flow that sticks to the foot of the screen and comes to rest in a place of its own at the page's end. In the prototype the button met neither bar at any scroll stop, on six pages, in both languages, from 320 to 1920px.
- From 768 to 1279px the app is a framed card on a desk (D38). An element in the page's flow is inside the card by construction; a window fixed to the screen is not, so the corner window must take its place from the button.
- The installed dialog (Base UI 1.8.0) lets a button open a window mounted somewhere else (Dialog.createHandle), so one window can live at the root and stay open from page to page. Three traps came out of the prototypes: a new button on each page is a new trigger unless every one carries the same id; a press before the window is mounted is lost without a trace; and a file of the chat that fails to load takes the whole page down unless an error boundary catches it.
- A sheet fixed to the foot of a phone's screen ends up behind the on-screen keyboard, and on an iPhone the page behind a modal dialog can still be dragged when Safari's bar is collapsed. Base UI's Drawer answers both (its keyboard provider, and a viewport that cancels stray touches), and the prototype on it kept the text box above the keyboard. No test on this machine can show an iPhone's keyboard, so the owner's phone decides early, not last.

### Decided without asking, for the owner to overrule

- The test link is any address of the site with `?talk=on` added. The browser remembers it (localStorage, "rizalai.talk") until an address with `?talk=off` is opened. The address keeps the words, so a link passed on turns the chat on for whoever opens it. It works on the live site and on previews. It is the only switch for now: opening the chat to everyone will be a second switch, added with the real chatbot.
- A tester opens the link in Safari or Chrome itself (from a chat app: "Open in Safari"). The app installed to an iPhone's home screen keeps its own storage and has no address bar, so the link cannot reach it; it is first seen with the chat when the chat opens to everyone (tech debt).
- The button is in the page's flow, not fixed to the window. While the page's end is below the screen it sticks to the foot of the screen, at the right. At the page's end it rests in an 88px strip above the foot menu, in the foot menu's color, where it covers nothing. That strip exists only when the chat is on, and with it a page that was exactly one screen tall can start to scroll a little (/works on a tablet and a laptop, /quiz and /contact on a 320px phone).
- On the contents page under 1024px the button sits above the start bar and moves with it. When the contents are shorter than the screen (a tablet held upright), the start bar rests in mid-page today and the button rests on it there.
- On the front page the button stays away until the first screen's start button has scrolled off the screen. On a short phone, and in a chat app's own browser, it would otherwise lie on the right end of that button at first sight. One exception: while the chat window is open (a reader on a wider screen arrives at the front page with it open), the button stays, because it is how the window is closed and where the keyboard's focus returns.
- While the page scrolls under it, the button passes over the right end of whatever is there, as any button that stays on screen does. It never covers the start bar or the foot menu, and at rest at the page's end it covers no link and no button. Only the button takes presses: a link beside it can be pressed.
- On a phone the sheet covers the page: the page behind does not scroll or take presses until the sheet is closed. A drag down closes it, as does its close button, a press outside, or Escape. If the page changes (the browser's Back), the sheet closes. A phone turned on its side still gets the sheet: the corner window needs a screen at least 768px wide and 480px tall.
- The corner window leaves the page usable and stays open from page to page with the same conversation. It closes when the reader enters a lesson, and on the Talk page, where the chat is already in the page. Escape closes it from anywhere in the page, except an Escape that just closed the language menu.
- The Talk page has no round button. The front page's Talk band keeps "Coming later" for everyone until the chat opens to visitors.
- "Inside a lesson" means a lesson, its quiz and its end screens (/lesson/...) and practice (/practice).
- The button at the end of each lesson (plan 018) is not part of this plan.
- The look: a 56px round button in the bar's navy with a gold speech mark, the same in both themes, with the ink border and inner line of the app's buttons and no drop shadow. Its focus ring has two tones, gold inside and navy outside, because one tone vanishes on either the navy bands or the paper.
- On a keyboard with keys (a PC), Enter sends and Shift with Enter makes a new line. On a touch keyboard Enter makes a new line and the Send button sends, as chat apps on phones do.
- For a reader who cannot see: every line of the conversation starts with who speaks ("You"; "Rizal, AI character"), and words that only a screen reader speaks mark where a quote of his begins and ends. The quote's source is visible to everyone.
- No API change. The stand-in lives in the web app behind a small protocol of its own (as AGENTS.md asks of outside clients) and calls nothing. Its types are the web's own until plan 018 writes the chat's contract in the API first; the window's props will follow that contract (tech debt).
- The stand-in gives one sample answer, with one quote. The sample does not speak in the first person: it says it is a sample and what the first chapter of the Noli says of Capitan Tiago's house, then quotes it. Words written here are not put in his mouth before the real chatbot and its rules exist. So a tester can see every state, three words steer it: a message with "spoiler" gets the warning first, a message with "error" fails once and works on "Try again", and the eleventh message of a visit gets "resting". A note in the chat says the answers are samples; it shows only while the stand-in is in use.
- The conversation is kept in memory only: it survives a move to another page and is gone on reload. Nothing is written to the browser's storage (plan 018, behavior 10).
- The accessibility scan stays outside the repo, as in plan 022, so no dependency is added.

### Behaviors

The switch:

1. Given a browser that never opened the test link, when any page loads, then the page holds no chat button, no chat window and no chat element at all, it asks for none of the chat's files, and /talk says "Coming later".
2. Given an address with `?talk=on`, also among other words a chat app added to it, when it is opened, then every page of the site shows the chat from then on, also after a reload and on pages reached by a link. `?talk=off` ends it.
3. Given a browser that refuses storage, when the test link is opened, then the chat is on until the page is reloaded, and nothing breaks.
4. Given the chat is on, when one of the chat's files fails to load, then the page is whole and usable and shows no chat button.

The button:

5. Given the chat is on, when /works, /life, /quiz, /contact or /chapters loads, then a round button named "Talk to Rizal" is at the bottom right, 56px across, reached by keyboard after the page's content and before the foot menu. It is offered only once the window is ready to open, so no press is lost.
6. Given the chat is on, when the front page loads, then the button is absent while the first screen's start button is on screen, and present once it has scrolled away.
7. Given the chat is on, when a lesson, its quiz or practice is open, then there is no chat button. On /talk there is none either.
8. Given a phone at 320 or 375px wide, also 460 and 500px tall, in English or Tagalog, with the phone's safe area at 0 and at 34px, at every scroll position of every one of those pages, then the button's box never meets the start bar or the foot menu, and at the page's end it covers no link and no button.
9. Given a link that lies beside the button at the foot of the screen, when it is pressed, then it works.
10. Given a tablet at 768px, then the button is inside the framed card. Given 1280px or wider, then it is at the right edge of the window, below the bar at the top and above the foot menu.
11. Given the button has the keyboard's focus over a navy band and over paper, in both themes, then its focus ring can be seen.
12. Given the page is printed, then neither the button nor the window is on paper.

The window:

13. Given a phone, when the button is pressed, then a sheet rises from the foot of the screen with the chat in it, and the on-screen keyboard stays down. The page behind does not scroll or take presses. A drag down, the close button, a press outside or Escape closes it, and focus returns to the button.
14. Given the sheet with the on-screen keyboard open, then the text box, the close button and the line that says this is an AI character are all on screen, and the page has not zoomed (the text box's text is 16px or more).
15. Given a screen at least 768px wide and 480px tall, when the button is pressed, then a small window opens above the button, its right edge on the button's right edge, inside the framed card. It never covers the button, at the top of a page, at its end, or on a one-screen page. The page behind stays usable. The window closes on Escape, on its close button or on the round button, with one press.
16. Given the window open, when the reader goes to another page of the menu, then the window is still open with the same conversation and what was half typed, the new page's button says it is open, and closing it returns focus to that button. When the reader enters a lesson or opens /talk, then it is closed. Under 768px the sheet closes on any change of page.
17. Given the window open and the language menu open, when Escape is pressed, then only the menu closes. A second Escape closes the window.
18. Given the window open from 768px, when the reader moves with Tab, then the order is: the round button, the foot menu, the window, the round button.
19. Given any chat screen (the sheet, the window, the Talk page), then it says in plain words that this is an AI character and that what it says is not Rizal's own words (plan 018, behavior 1). The window is named, that line is its description, and it is also tied to the text box, so a screen reader speaks it before the first answer. While the stand-in is in use the screen also says the answers are samples.
20. Given the chat is on, when /talk loads, then the same chat shows in the page at full size in place of "Coming later", and it is the only chat on the page.
21. Given a window 320px wide and 256px tall (a laptop at 400 percent zoom), when the sheet is open, then the close button, the text box and Send are in view, and the conversation is the part that scrolls.

The conversation, on the stand-in:

22. Given a question, when it is sent, then it shows in the conversation at once, the words "Writing an answer" show while the answer is on its way, and the answer follows, whole. The text box is emptied, and the focus is in the text box, also after a press on Send. An empty message cannot be sent, and Send is never switched off while it has the focus.
23. Given a keyboard with keys, when Enter is pressed, then the message is sent, unless a letter is still being composed (an accent, an input method). Given a touch keyboard, then Enter makes a new line.
24. Given an answer that quotes Rizal, when it shows, then the quote is set apart, its source is named beside it, it carries the language it was written in, and code has checked it as a verbatim substring of the passage it names. A quote that fails the check is shown as plain text of the character's, never as his (plan 018, behavior 2).
25. Given any line of the conversation, then it starts with who speaks, and a quote of Rizal's has words before and after it that a screen reader speaks.
26. Given an answer, when "Where this comes from" is opened, then the passages used are listed, each with its source, and the button says which answer it belongs to (behavior 6).
27. Given a question whose answer would reveal a chapter not yet read, when it is sent, then a warning shows first, and the answer shows only if the reader agrees. After the choice the focus is in the text box (behavior 7).
28. Given the day's messages are used up, when one more is sent, then the chat says it is resting and gives no answer. The text box stays usable (behavior 8).
29. Given a message longer than 500 characters, when the reader tries to send it, then it is not sent, the words are kept, and a line tied to the text box says why. The limit shows before it is reached (behavior 11).
30. Given an answer that does not arrive, when the wait ends, then a line says so and offers "Try again", which sends the same question and puts the focus in the text box. The reader's words are not lost.
31. Given a conversation, then nothing of it is in the browser's storage, and after a reload it is gone (behavior 10).
32. Given a chat screen, then it has one live region, the conversation, present and empty before the first message; a new line is spoken once; and the conversation scrolls to a new line only if the reader was at its end.
33. Given Tagalog, then every word of the chat's own is in Tagalog. A quote stays in the language it was written in.

Cost when off:

34. Given the chat is off, then each page's first load of JavaScript grows by at most 2 kB over today's (5 kB on the lesson), and the layout baselines are unchanged.

### How it is built

- lib/talk/switch.ts: the mark in the browser, read like the language and the theme (a module store with useSyncExternalStore; the server's answer is "off", so the server's page and the browser's first render agree). The address is read once in the browser when the store starts, with URLSearchParams. It also holds a "ready" mark that the window sets once it is mounted. It exports a reset for tests. It imports nothing from Base UI.
- components/talk/TalkSpot.tsx: the button's place in a page. Nothing when the chat is off or the window is not ready. When on: a strip 88px tall in the page's flow, in the foot menu's color, and after it a holder with no height that sticks to the foot of the screen and carries the button. The holder has no height, so nothing but the button lies over the page. Its sticky offset keeps the button max(1rem, the safe area) above the screen's edge; above the start bar the offset is the bar's height, exported by ReadingBar.tsx beside CLEAR_OF_READING_BAR and used only while the bar is there. The button's code is loaded on demand (React.lazy, in Suspense with an empty fallback, inside an error boundary that renders nothing). Placed by SitePage before the foot menu (not on /talk; on the front page only once the first screen's start button has left the screen), and by the contents page in one of two places, chosen in code by a media query at 1024px so that only one button is ever in the page.
- components/talk/TalkHost.tsx, mounted once in app/providers.tsx after the page: nothing when off. When on it starts loading the window at once, never at the first press, in Suspense inside an error boundary that renders nothing. It imports nothing from Base UI and not the handle.
- components/talk/TalkWindow.tsx (loaded on demand): the open state, the half-typed text and the shared handle. From 768 by 480px a Base UI Dialog, not modal, with disablePointerDismissal, placed from the round button's box when it opens and kept there on resize and on scroll. Otherwise a Base UI Drawer on the same handle (Drawer.Root, Drawer.VirtualKeyboardProvider, Drawer.Viewport, Drawer.Popup), with the header and the text box outside the scrolling part, the text box lifted by the keyboard's inset, its foot padded by the safe area, and no blur on the backdrop. Crossing the size with the window open keeps it open, with the text. It closes itself when the path is a lesson, practice or /talk, and under 768px on any change of path. An Escape another control already used does not close it.
- The round button is the window's Dialog.Trigger through the shared handle, with one fixed id on every page ("talk-button"). So the dialog knows how it was opened (a touch puts focus on the sheet, not the text box; a keyboard puts it in the text box), the button's state is right after a page change, and focus returns to it. It is a button element with the speech mark drawn inline, with no text selection, no long-press menu and no tap highlight.
- components/talk/Chat.tsx: the title, the label (with an id: it describes the dialog and the text box), the conversation (role "log", polite, named, in the page before the first message, with no live region inside it), "Where this comes from", the warning, the text box and a Send button of 44px or more. The lines "Writing an answer", the failure, "resting" and the warning are ordinary lines of the conversation. The line for a message that is too long belongs to the text box (aria-invalid, aria-describedby, its own polite region outside the conversation). Used by the window and by /talk.
- lib/talk/thread.ts: the conversation, in memory. lib/talk/types.ts: the stand-in's protocol, with each passage's language. lib/talk/standin.ts: the stand-in.
- The quote's highlight moves out of components/card/ReflectionCard.tsx into a shared part with the same output, so the voice card's layout baseline does not change. The chat asks it for more: the spoken words around a quote, the source in a cite, and the language.
- components/LanguagePicker.tsx: the Escape that closes its menu is marked as used.
- The stand-in's passage is the first paragraph of the Noli in Spanish. A unit test reads the corpus file (apps/api/data/raw/noli_es_rizal_1887.txt), folds its line ends the way the ingest does, and fails if the passage is not one of its paragraphs word for word, or the quote not in the passage. A missing file fails the test.
- Behavior 34 is measured, not gated: a production build of main and one of the branch are compared page by page. What runs with every push is a browser test: with the chat off no file of the chat is requested, and with it on one is, so the test cannot pass for no reason.

### What the owner's phone has to show

No test here shows an iPhone's keyboard, Safari's bars, the safe area or VoiceOver. Five minutes in Safari, right after the window is built and before the conversation is:

0. Today, on the live site: in a lesson, open a word's sheet with Safari's bar collapsed and drag the dimmed page. Does the page behind move?
1. Front page: scroll down and up so Safari's bar shrinks and returns. The button stays clear of the bar and of the bottom edge.
2. Contents page: the button rides on the start bar with no gap and no overlap.
3. Press the button: the sheet is up at once and the keyboard stays down. Drag the dimmed page, and drag the conversation past both ends: the page behind stays still.
4. Press the text box: the text box, the close button and the "AI character" line are all on screen, and the page has not zoomed.
5. Type and press Send: the keyboard stays up and the sheet does not jump. Drag the sheet down: it closes.

With VoiceOver on, at the second look: the label is heard before the conversation and again on reopening; an answer is heard once, with its speaker, the start and end of Rizal's words, and its source; the page behind the sheet cannot be reached by swiping.

### Dependencies

PR #35 merged (this plan edits SitePage, the contents page and ReadingBar, which it changed). The owner's approval of D50 and SPEC.md 4.2. The Tagalog for about twenty-five new strings needs the owner's approval, as always.

## Phase 1: Document

DECISIONS.md D50. SPEC.md 4.2 rewritten. Plan 018: the first box of phase E ticked, and a line that the round button is added by D50. docs/tech-debt.md, items 72 to 76: the chat's types are the web's own until the contract is written; the installed app cannot be reached by the test link; the phone's keyboard, the safe area and VoiceOver rest on the owner's phone alone; the service worker answers a failed script request with a page (older than this plan); the sheet hides the page behind from screen readers. docs/rollback.md, "Plan 023": revert the merge; a browser that still has the mark shows nothing, since the code that reads it is gone. docs/architecture.md gains lib/talk and components/talk when the build is done.

## Phase 2: Plan

- [x] The owner approves D50 and SPEC.md 4.2 (2026-12-29)
- [x] Tests first, phase by phase: the switch; the button's place; the window in both forms; the conversation's states; the Talk page (the exceptions are named in Phase 3)
- [x] The switch, the on-demand loading and the error boundary, with a production build to prove the pages are still static (they are) and inside the budget (one page is 106 B over, see Phase 3)
- [x] The button's place on the seven pages
- [x] The window: sheet and corner, with a bare text box
- [ ] The owner walks the five-minute list on the phone (not done; the conversation was built without waiting for it, since the branch is local and nothing ships)
- [x] The conversation on the stand-in
- [x] The Talk page at full size
- [x] Browser tests: a phone spec and a wide spec; the layout gate unchanged with the chat off
- [x] Measured in a browser: the button against the bars at every scroll stop, both languages, 320 to 1920px; the window against the button; an accessibility scan with the chat open
- [x] An independent review, and its fixes (one AI reader; no blocker; two findings fixed, the rest recorded: Phase 4)
- [x] The owner approves the Tagalog: on 2026-12-30 the owner answered "approve" to the report that listed the 29 chat strings in pull request 37's table as waiting for approval (the strings as plan 026 left them)
- [ ] The owner's second look on the phone, with VoiceOver

## Phase 3: Implement

Built on 2026-12-29 by three AI builders, on the local branch feat/chat-bubble (nothing pushed): one for the switch, the button and the window; one for the stand-in, the conversation store and the quote check; then one for the conversation's screen and the Talk page, who had the other two's reports. I read their reports, ran the suites again myself and looked at the result in a browser. What follows says whose number each number is.

### Red first

From the builders' reports; their logs are in the session's scratch folder and will not outlive it.

- The stand-in, the quote check, the quote part and the store: each test file was run with no module (the import failed), then against an empty stub, so that the failures were assertions: 17 of 20, 23 of 25, 21 of 25 and 53 of 56 failed.
- The switch: 10 of 12 failed ("expected false to be true"). The button, the window and the bare chat: every new test failed but one. The seven pages' places for the button: 14 of 28 failed.
- The conversation's screen, the text box and the Talk page: 48 of 49 new tests failed before any code.
- Not red first, as their builder said plainly: three unit tests (the passages scrolled into view) and the conversation builder's ten browser tests were written after the code. They were proven by breaking the code: each of 55 one-line breaks for the unit tests and 26 for the browser tests ended caught by an assertion, after three browser tests that missed a break were tightened. The first builder broke its own code 36 ways: 35 caught; the one miss (the button's place registered a frame late) ends in the same state.
- Faults the first runs in a browser found and fixed: a page change was lost when a chat file failed to load (6 of 10 presses), which is why the loader is hand-written (below); the small window covered the top bar by up to 41px on a short screen; in a window 320 by 256 an answer arrived below the edge and the conversation did not follow.

### Green

My own runs on the rebased branch (on main with PR #35): 75 files, 872 unit tests pass (coverage 96.92, 93.12, 96.49, 97.95); typecheck and lint are clean; the whole browser suite against the dev server gives 114 passed and 75 skipped (each spec skips the widths it is not for), none failed, with the layout baselines untouched. After the review's two fixes (Phase 4): 878 unit tests (coverage 96.94, 93.23, 96.51, 97.97) and the same 114 and 75 in the browser. I opened the chat on /works at 390 by 844 with touch and at 1280 by 800, in both languages, asked a question, opened the sources and (in English) got the warning: no error in the console, and the pictures look right.

The builders' own measurements, not repeated by me: the button against the bars at every 24px of scroll, 12,059 stops in Chromium at 13 sizes from 320 by 460 to 1920 by 1080 and 3,729 in WebKit at 4 sizes, in both languages, none touching, and 1,735 more with an emulated 34px safe area; an automated accessibility scan (axe 4.10.2) of the window and the Talk page, 20 scans in three sizes, both themes and both languages, empty and with a conversation, no violations; the lowest text contrast 4.96 to 1.

### As built, where it differs from "How it is built" above

- The chat's files are fetched by a small hand-written loader (components/talk/part.ts), not React.lazy. React.lazy reports a failed file by throwing while React draws, and in the browser that dropped a page change already on its way. With the loader a failed file gives nothing and throws nothing.
- The switch is read once at the root (components/talk/TalkHost.tsx, wrapped around the page in app/providers.tsx), which fetches the button and the window. A page only marks the button's place (TalkSpot asks a React context). This keeps the code that every page loads small.
- The window does not read the page's address. It closes when the page it arrives on has no place for the button. Today that is a lesson, practice and the Talk page, as planned, and also /about and the not-found page.
- lib/talk/switch.ts holds the switch only. The "ready" and "open" marks are in components/talk/marks.ts, which comes only with the chat, together with a mark that tells the Talk page the window has gone, so the page never shows two chats.
- The error boundaries are inside the button's and the window's own files.
- A tab that is already open does not follow ?talk=on or ?talk=off used in another tab until it is loaded again.
- The small window's top limit is read from the page's header, so it is shorter on a short screen where it would have covered the bar.
- The stand-in's protocol has a field the plan did not: the client says that it gives samples, and the note "every answer here is a sample" shows only then. A reply says which of three kinds it is in a field named status. The word "error" fails every other asking of the same question. Once the ten questions are used, the stand-in rests whatever the question says.
- The quote check is a little stricter than planned, always toward showing less as Rizal's: a quote of only white space is dropped, the same words are kept once, and a thing that is not an answer is refused and becomes a failed turn.
- The conversation: the reader's own question is always scrolled into view; opening "Where this comes from" scrolls its passages into view; while an answer is on its way Send does nothing and says so to a screen reader; the mark on a question that is too long shows when it is refused, not while typing; each button inside an entry names its question or answer.
- components/talk has more files than planned: Conversation.tsx, Ask.tsx (the text box), TalkPageChat.tsx (the Talk page's chat), TalkBoundary.tsx, useMedia.ts, ids.ts, handle.ts. Chat.tsx is the frame around them.

### Behavior 34, the cost with the chat off

Measured by the builders on Turbopack production builds, gzipped, against the branch's base (not repeated after the rebase, which changed no chat file): every page is still static except the lesson. First-load JavaScript grows by 1,287 to 1,899 B on the pages, 593 B on /about, 2,822 B on the lesson (allowed: 5,000), and 2,106 B on /life (allowed: 2,000, so 106 B over). The stylesheet grows 1,228 B on every page; the behavior names JavaScript only. No test holds these numbers. With the chat on, four more files are fetched, 50.8 kB gzipped, on a lesson too, although it has no button.

The 106 B is left for the owner: part of it is the stand-in, which leaves when plan 018's client replaces it.

### Scope check

Nothing outside the plan: no dependency added, no API or contract change, no interface string added beyond the 26 committed before the build. The builders rewrote three of each other's placeholder tests when the real behavior replaced the placeholder, and one wait was added to a test that had failed once in three runs.

## Phase 4: Review

Self review: every word on screen comes from en.ts and tl.ts; an answer is drawn as text, never as markup; a quote is marked as Rizal's only after lib/talk/quotes.ts has found it letter for letter in a passage the answer came with, and a unit test checks the stand-in's passage and quote against the corpus file.

The independent review, 2026-12-29: one AI reader who had not seen the builders' work, given the branch and asked first whether anything changes for a visitor with the chat off. It built main and the branch for production and compared them. Its verdict: no blocker.

- Chat off: on nine pages at 375, 320, 768 and 1440px in Chromium and at 375px in WebKit, every element, attribute, text and box was the same as on main but for one attribute with no effect, `data-talk-waits` on the front page's start link (so behavior 1's "no element" holds, and one attribute is added). No chat file is asked for. The voice card in a lesson is the same, markup and boxes. Eight strange values in storage leave the chat off, and a browser whose storage throws shows whole pages.
- Chat on, in Chromium and WebKit against the dev server: opening and closing every way, focus, page changes, the language and the theme, nine window sizes, and every state of the conversation worked as planned.
- The rules: the stand-in's passage is a paragraph of the corpus file and the quote is in it; markup in an answer is drawn as text; no word is written in a component; no em dash.
- It broke the code 23 ways in a scratch copy: the unit tests noticed 22 (the one left behaves the same).

Fixed, tests first:
- A passage that is not a passage (nothing, or with words or a source that are not text) was stored as an answer and then broke the screen, and the chat stayed away until a reload. The answer check now refuses it, and the turn fails with Try again. Unit, 4 failed before ("expected function to throw an error, but it didn't").
- In a browser that cannot size a text box by its content (Safari before 26.2, Firefox), one line of a long question stayed in view. The height is now set from the text there. Unit, 1 failed before ("expected '' to be '98px'", with the number as I first wrote it). Measured in Chromium and WebKit with the browser's own sizing switched off: 44px empty, 112px with four lines and with nine, 44px again when emptied, the same as with it on. Not tried in a real older Safari or in Firefox.

Left, each recorded: a quote made of short fragments passes the check letter by letter (tech debt 78, a decision for plan 018: it cannot happen with the stand-in); small things about the button and the window (79); and the test link's stickiness, which is the owner's call (79).

Not checked by anyone: a real iPhone (its keyboard, Safari's bars, the safe area), a screen reader listened to by a person, Firefox, the installed app, and paper.

### The first run on GitHub, 2026-12-30

After the rebase on main with PR #36: 76 files, 880 unit tests pass (coverage 96.94, 93.23, 96.51, 97.97), typecheck and lint clean, 116 browser tests pass and 75 are skipped. Then the branch was pushed, and GitHub's run failed one browser test of 191: "off, a page holds nothing of the chat and asks for none of its files".

The cause was in the test, not in the chat. Every browser run before the push, the builders' and mine, was against `next dev` with no flag, because `next dev --turbopack` cannot start in a working copy whose node_modules is a link. GitHub runs `pnpm dev`, which is Turbopack. Turbopack gives the Talk page a pointer file of 647 bytes, named after the chat's file, that lists what to fetch once the chat is wanted. The test knew a chat file by its name, so it took the pointer for the chat. With the chat off the chat's own code is still not fetched.

- The test now reads each file it suspects and leaves out a pointer (under 2 kB, and it calls itself an "async loader"). It is also stricter with the chat on: exactly the button and the window on a page, and the page's chat only on /talk. Seen failing on Turbopack before the change (the pointer's address in the list), passing after. Broken two ways to prove it still bites: the Talk page asking for its chat with the chat off, and the host asking for the window with the chat off. Each failed the test, naming the part.
- On Turbopack one test from plan 022 failed 3 times in 18 under load: "a part's address put in the address bar, with no link clicked". It typed the part's address a few milliseconds after the page arrived, before the page had come alive, which no reader can do. It now waits until the router has put its state on the entry: 42 of 42 passed. The few milliseconds are real and are recorded as tech debt 80.
- The whole browser suite against the Turbopack dev server, the way GitHub runs it: 116 passed, 75 skipped.

What I take from it: before a push, run the browser suite the way GitHub does, on Turbopack, with a hardlinked copy of node_modules.

## Phase 5: Retrospective

- What went well: the switch. Because the chat is off unless the test link was opened, the whole thing could be built, reviewed and changed twice (a new character, then a new picture) with no visitor seeing any of it, and the review could prove the pages are the same with it off.
- What went well: the answer check was written before there was a real answer to check. The stand-in's quote is found letter for letter in the corpus by code, so the rule the product stands on was in place before the chatbot.
- What I got wrong: every browser run before the first push was on the plain dev server, and GitHub runs Turbopack. The first run on GitHub failed on a test that took Turbopack's pointer file for the chat. Since then the browser suite runs on Turbopack before a push.
- What the review caught that I had not: an answer whose passage is not a passage broke the screen until a reload, and a long question showed one line in browsers that cannot size a text box by its content.
- Still open at the end of the plan: the owner's walk on a real phone and the second look with VoiceOver (both unticked above), /life being 106 B over its allowance, and tech debt 78 to 80.
- Process note: the plan asked for the owner's five-minute walk before the conversation was built, and I built on without it. It cost nothing this time because nothing shipped, but the box is still open and I report it as open.
