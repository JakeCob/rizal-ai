# Plan 019: the quiz is optional

Status: built, 2026-12-28; the owner said to merge on 2026-12-29. PR #32, after PR #30.

The owner, 2026-12-28: "for the quiz part it shoud be not mandatory for all users".

Until now a chapter was a story with questions between its lines, and the next chapter stayed locked until every question was answered. A reader who only wanted the story could not go on. That fits a course, not a book, and the owner has said the app is about Rizal and his works, for students and for anyone.

## Phase 0: Setup

### Settled with the owner, 2026-12-28

- How: a choice after the story. When the story ends, two ways on: take the quiz, or the next chapter. Reading the story alone marks the chapter as read.
- Order: chapters still open one at a time, by reading, quiz or no quiz.
- When: before the launch, as its own pull request after PR #30. If it is not solid by the evening of 2026-12-29, it waits and the launch goes without it.

One thing the owner was not told when answering, raised in the pull request: the questions used to come between the story's lines (seven or eight of the ten were attached to a line). A choice after the story means the story now plays straight through, and all ten questions come after it, for those who choose them.

### Behaviors

1. Given a chapter is opened, when the reader continues line by line, then no question interrupts the story.
2. Given the last line, when the reader continues, then a screen says the chapter is read and offers "Take the quiz (N questions)" and "Next chapter", with a note that the quiz is optional.
3. Given that screen appears, then the server records the chapter as read, once. No XP is given and nothing goes to review. The day counts for the streak.
4. Given a chapter that was read, when the contents load, then it shows as read and the next chapter is open, whether or not the quiz was taken.
5. Given the last published chapter, when its story ends, then the second choice is "Back to contents".
6. Given "Take the quiz", then the questions run in order, and the end screen, XP, review and streak work as before.
7. Given a reader who took the quiz after reading, then the quiz counts in full: the read record does not hide any answer from grading.
8. Given the record cannot be saved, then the screen says so and both choices stay.
9. Given the story's end, then the "In Rizal's voice" card is on that screen, so a reader who skips the quiz still sees Rizal's own words. It is also on the quiz's end screen, as before.
10. Given a chapter with no question that can be played, then the screen offers only the way on.
11. Given another learner, then one learner's reading changes nothing for them.

### Design

- API: `POST /lessons/{id}/read` (contract `ReadOut`: lesson id and streak count). It writes `user_progress.read_at`, a new nullable column, and keeps the first time on a repeat. The contents call a chapter done when it has `read_at` or `completed_at`. `completed_at` stays the quiz's own time, so completion's "answers since the last completion" rule is untouched.
- Migration `9d3f0a71c5e2`: one nullable column. The API that ran before keeps working, and every chapter finished under the old rule stays done.
- Web: the runner's state machine gains a "choice" phase after the last line and a START_QUIZ action. A line's `exercise_after` stays in the lesson contract and the content files, unused by the runner (tech debt 61).
- The lesson page works out the next chapter's address from the contents it already has in cache.
- No flag. The change is the product's new rule; the rollback is the revert (the column can stay).

### Dependencies

PR #30 (the contents live at /chapters). The Tagalog for five new strings needs the owner's approval.

## Phase 1: Document

D48 in DECISIONS.md. SPEC.md sections 6.2, 6.3 and 6.5. Tech debt 61 and 62. Rollback: docs/rollback.md, "Plan 019". docs/architecture.md: the column and the endpoint.

## Phase 2: Plan

- [x] API tests first: auth and unknown lesson, read marks done with no XP and no review, a repeat keeps the first time, the quiz after reading counts in full, scoped to the user (5 failing, then green)
- [x] The column, the migration, the endpoint, the contents' rule; contracts exported and web types regenerated
- [x] Web tests first: the state machine (4) and the story's end screen (6), all failing before the code
- [x] The state machine, the end screen, the client and its mock, the lesson page, the strings in en.ts and tl.ts (Tagalog is a draft)
- [x] The older unit and browser tests moved to the new flow (9 unit test files, 12 browser specs)
- [x] Layout baselines from the GitHub runner: none moved
- [x] The owner approves the Tagalog (by the owner's word to merge, 2026-12-29, after being told that merging counts as approval)
- [ ] The owner tries the preview

## Phase 3: Implement

Red first. API: the five new tests failed (404 for the new address, and a wrong use of the token helper in the tests themselves, fixed before the code). Web: 9 of the 10 new tests failed before the code (the tenth, "START_QUIZ does nothing outside the choice", passes against any reducer that ignores unknown actions, so it was never red).

Not red first, said plainly: the two client tests for the new call (its address, and the mock marking the chapter done) were written after the client.

After the code, 29 older unit tests and 14 older browser tests failed, all because they walked the old path (a question after the second line). They were moved to the new path with their assertions kept. Five had lost their subject and were replaced by the nearest true behavior: an attached exercise does not interrupt the story; the quiz starts on the first exercise; lines scroll into view through the story and the window goes to the top at its end; audio is not stopped between lines and stops when the story ends; Enter reaches the choice and the quiz button answers to Enter when focused. One new browser test: a reader who skips the quiz still has the chapter read.

Now: API 93 percent coverage with every test passing, ruff and mypy clean; web 439 unit tests, the type check, lint and the production build clean; 43 browser tests pass locally, the six layout snapshots among them unchanged.

Looked at by eye: the story's end at 375px in light and at 1366px in dark.

Skipped, and why:

- Safari on a real iPhone: no such device here.
- A layout baseline for the story's end screen (tech debt 62).
- The migration has run on the local test database only. On Railway it runs as the pre-deploy command when this merges.
- The global Enter key does nothing on the story's end screen, on purpose: there are two ways on, and neither is the default.

## Phase 4: Review

Security: the new address requires a session, filters on the current user's id, accepts only a published lesson, and takes no body. A learner can mark a chapter read without reading it by calling the address; that only opens the next chapter of a public book. Performance: one small request at the story's end, not awaited by the screen. Feature flag: none (see Design). Knowledge share: the comment at the top of components/runner/Runner.tsx and of lib/runner/reducer.ts describes the flow; the pull request explains the frontend choices.

## Phase 5: Retrospective

Written 2026-12-29, after the merge (PR #32, live the same day).

- Went well: the change sat in one state machine, so the story no longer stopping for questions needed no new screen logic elsewhere. The API change was one nullable column and one endpoint, safe to deploy before the web.
- Went badly: I described the old flow to the owner wrongly (questions were between story lines, not after), and only saw it when writing the tests. Read the runner before describing it.
- Still open: no chapter has been recorded as read on the live site (0 rows with `read_at` on 2026-12-29). The owner's phone play-through (issue #3) is the first real check; count the rows again after it. Retaking a quiz adds XP each time, which the quiz page (plan 021) made one tap away; the owner has not decided.

