# Plan 014: launch on Rizal Day, audio first, then the book screens

Workflow phases 0 to 5. Status: planned, no code written. Opened 2026-12-25. Same setup as plan 013 (architect, builder, reviewer, tester as Claude Code agents). Depends on SPEC 1.1 and D41 to D43 (PR #8) being accepted.

Scope: everything SPEC.md section 5 asks for before the public launch on 2026-12-30. Audio comes first because it needs the owner's ear and blocks two exercise types. The screens follow the owner-approved mockup: https://claude.ai/artifact/FDDMXBgj5jB4xRhHNxDLUe (private to the owner; export the screens as PNG into the task brief).

Not in scope: the reading guide chatbot, margin-note feedback, the gasera streak lamp, new lessons, automatic playback, word audio.

## Phase 0: Setup

### Analysis

Found by reading the code on 2026-12-25:

1. **Automatic Vercel deploys from GitHub fail.** The checked main pushes from the last rounds all failed, the latest about 4 seconds after it started, which points to a project setting rather than the code. The live site is up because earlier rounds deployed from the CLI (docs/deploy.md section 4). The CLI route still ships the launch, so this is worth fixing but does not block it.
2. **Skipping a silent listen_tap needs two changes, not one.** The runner can treat the key as already run. But `complete_lesson` loops over every exercise, scores a missing attempt as wrong, and schedules it for review, so the skipped exercise would come back in practice, still silent.
3. **Removing hearts would hide review.** The only link to `/practice` is on the out-of-hearts screen (Runner.tsx). The home screen needs its own review entry in the same change.
4. **A mistake already returns in review.** `record_review` schedules every exercise at completion with its result, so no new scheduling is needed.
5. **The raised lip is written by hand in 11 places** across 5 files. One shared button component replaces them.
6. **Each tap builds a new Audio object** (VignettePlayer, ExerciseView), so two fast taps talk over each other. `play()` can also reject, and nothing catches it.
7. **`GET /audio/{key}` blocks the event loop** (tech debt 28). That matters as soon as real audio is served.
8. **The bake-off plays one voice per engine.** Google has several Filipino voices, and the story has several speakers.
9. **The MMS model is licensed CC BY-NC 4.0** (non-commercial). Fine to listen to. Not a safe pick if RizalAI may ever earn money.
10. **Lesson and unit titles exist only in English.** The Tagalog interface needs a second title in the content files, which is a contract change.

### Behaviors

Audio (Task B). The owner chose VoxCPM2 by ear on 2026-12-25, so task B grew into its own plan, docs/plans/015-audio.md, which holds the full list of behaviors. The ones first written here:
- Given the bake-off, when it runs, then it renders the same lines in every available voice into files named by voice. (The Google voices were dropped: a free voice passed, and there are no credentials to test with.)
- Given the chosen voices, when audio is rendered, then all 56 vignette lines and 14 listen_tap transcripts have a URL that returns 200 in production.
- Given a line is playing, when the learner taps another, then the first stops before the second starts.
- Given playback fails, when the learner taps play, then nothing throws and the button can be tapped again.

Missing audio (Task C):
- Given a listen_tap with no audio_url, when the lesson runs, then it never shows, the progress bar can still reach the end, and the lesson completes.
- Given that lesson is completed, when it is scored, then the skipped exercise is not in the score, not in the results, and not in the review queue.
- Given a silent listen_tap already in someone's review queue, when due items load, then it is left out.

No hearts (Task D):
- Given any number of wrong answers, when the lesson runs, then it never ends early and no heart shows anywhere.
- Given a wrong answer, when it is posted, then stored hearts do not change.
- Given due items, when the home screen loads, then a review entry shows how many are due and opens `/practice`.
- Given an exercise that is not due, when a review answer is posted, then the API refuses it with 409 (closes tech debt 21 for good).

Home and buttons (Task E):
- Given the home screen, when it loads, then units are parts, lessons are rows with their Noli chapter numbers, read ones are checked, and a red ribbon marks the current one.
- Given a screen reader, when it reads a row, then it hears the title, the chapter, and read, current, or locked.
- Given all published lessons are done, when the home screen loads, then it says more chapters are coming and offers review.
- Given any button, when rendered, then it is flat with an ink border, at least 44px tall, and has a visible focus ring.
- Given the home or completion screen, when rendered, then a feedback link is reachable.

Language (Task F):
- As SPEC.md section 6.1.1. Also: given a missing Tagalog string, when CI runs, then the type check fails, so no screen can ship half translated.

### Tasks, order and dates

| Task | What | Issue | Target | Waits for |
|---|---|---|---|---|
| A | Fix automatic Vercel deploys, or confirm the CLI route works | new | Dec 26 | owner: deploy log or token |
| B1 | Voices for the bake-off (done by hand on Dec 25: VoxCPM2, six clips, a listening page) | #1 | Dec 25 | none |
| B2 | Owner picks by ear, D44 records it (done Dec 25: VoxCPM2, male take 2, female take 2) | #1 | Dec 25 | B1 |
| B3 | Plan 015: engine, casting, 70 clips, publishing, one shared player, a route with ranges, the AI audio note | #2 | Dec 27 | B2, owner: listens to 70 clips |
| C | Skip silent listening exercises | #2 | Dec 27 | none |
| D | Remove hearts, add the review entry | #4 | Dec 27 | none |
| E | Contents page, flat buttons, end state, feedback link | new | Dec 28 | D |
| F | Language picker | new | Dec 28 | E |
| G | Live reflections | #5 | Dec 28 | owner: OpenRouter key |
| H | Fixes from the phone play-through, tech debt 26 and 27 | #3 | Dec 28 | owner: bug list |
| I | Production check, 3 testers, demo, freeze | #6 | Dec 29 | A to E, H |
| J | Post | #7 | Dec 30 | I |

A, B1, C and D can start at once. E and F touch the same files, so they run in sequence.

**If time runs short, cut in this order:** G (cards show the passages alone), then F (move to January), then Tropikal. **Never cut:** B, C, D, H, or the 3 testers. If B is not done by the end of Dec 28, move the date instead of launching silent.

### File ownership

| Worker | Files |
|---|---|
| builders (B) | see plan 015, which splits task B into five builders with their own file lists |
| builder (C) | apps/web/lib/runner/reducer.ts and test; apps/api/src/rizalai/progress/router.py, progress/review.py, tests/integration/test_progress.py, test_review.py |
| builder (D) | apps/web/lib/runner/reducer.ts, components/runner/Runner.tsx, app/page.tsx, app/practice/page.tsx, app/lesson/[id]/page.tsx, components/tree/ProgressPanel.tsx and tests; apps/api/src/rizalai/progress/router.py, review.py, rules.py and tests |
| builder (E) | apps/web/components/tree/ (Contents.tsx and ChapterRow.tsx replace SkillTree.tsx and PathNode.tsx), components/ui/print-button.tsx (new), app/page.tsx, lib/tree/summary.ts, e2e specs, layout baselines; apps/api contracts/tree.py for chapter numbers; packages/contracts |
| builder (F) | apps/web/lib/i18n/ (new: en.ts, tl.ts, provider), components/LanguagePicker.tsx (new), every screen's text; contracts/lesson.py and tree.py (optional title_tl), content/units/ titles |
| reviewer | reads everything, edits nothing |
| architect | this plan, DECISIONS.md, docs/tech-debt.md, docs/rollback.md, docs/deploy.md, READMEs |

C and D both edit reducer.ts, progress/router.py and review.py: same builder, C first.

## Phase 1: Document

Tech debt closed when done: 6, 14, 21, 26, 27, 28. Tech debt 13 loses its refill half. New debt to record: the hearts columns and API fields stay until a later migration, and the language choice is per device, like the theme (tech debt 32).

Rollback:
- Audio: `rizalai bootstrap --clear-audio` turns audio off and `bootstrap --audio` restores it (plan 015 and docs/rollback.md). The clips are files in the repo and harm nothing.
- Hearts: revert the web and API commits. No migration, so nothing to undo in the database.
- Screens and language: revert and redeploy. Bump the service worker cache name each way.

Deploy order for D: web first, then API. An old cached page still reads a hearts number from the API, so the API keeps sending the field and it stays at 5.

## Phase 2: TDD plan

Red first, per task:

- **B:** see plan 015. First written here: a test that the bake-off returns one file per voice; a route test that a slow store does not delay `/health`; a player test that a second play pauses the first and that a rejected `play()` is swallowed.
- **C:** a reducer test with a null-audio listen_tap attached to a beat, and one in the tail; an API test that completing without that attempt gives a full score and no review row; a due test that leaves it out.
- **D:** a reducer test with six wrong answers that still completes; an API test that a wrong attempt leaves hearts at 5; a 409 test for an exercise that is not due; a home test for the review entry.
- **E:** row tests for the three states and their accessible names; an end-state test with every published lesson done; a test that no `-lip` shadow remains in `apps/web`; a Playwright run on the iPhone project from the contents page through lesson 1.
- **F:** a type-level check that `tl` has every key of `en`; picker tests for switching, remembering, and blocked localStorage; an e2e run that finishes lesson 1 in Tagalog mode.

### Checklist

- [ ] A. A web deploy reaches production, by GitHub or by CLI; docs/deploy.md says which (fixed in pull request #14 and proven on a preview deployment; production follows the merge)
- [x] B1. Bake-off: two VoxCPM2 voices, three lines, two takes each, rendered by hand on the VPS (the bake-off command follows in plan 015)
- [x] B2. Owner picked on a phone: VoxCPM2, male take 2 and female take 2; license Apache-2.0; D44 written as proposed
- [ ] B3. Plan 015 (its own checklist, B0 to B8): 70 clips rendered and heard, published, shared player, route, AI audio note
- [ ] C. Silent listening exercises skipped on web and API: builder, reviewer
- [ ] D. Hearts gone, review reachable from home: builder, reviewer
- [ ] E. Contents page, flat buttons, end state, feedback link: builder, reviewer, tester at three widths
- [ ] E2. Tropikal on titles, only if its license covers web apps and it has the accented letters
- [ ] F. Language picker: builder, reviewer, owner approves the Tagalog
- [ ] G. OpenRouter key with a spending limit; 7 reflections read by the owner: owner, architect
- [ ] H. Phone bugs fixed; tech debt 26 and 27: builder, reviewer
- [ ] I. `rizalai smoke` against production, 3 testers finish lesson 1, demo recorded, freeze
- [ ] J. Posted

### What only the owner can do

1. Read the Vercel deploy log, or give the agent access to it.
2. Create Google Cloud text-to-speech credentials. (No longer needed: VoxCPM2 passed.)
3. Pick the voice by ear, and listen to all 70 clips.
4. Play the 7 lessons on a phone and read the Tagalog aloud (#3).
5. Set the OpenRouter key. Never paste a key into a chat, an issue, or the repo. (The bucket keys are not needed for launch: plan 015 serves the clips from the API image.)
6. Approve the Tagalog interface text.
7. Find 3 testers now, not on Dec 29.

## Phase 3 record

Task A (Vercel deploys), 2026-12-25. Cause, read from the build log of a failed deployment (`vercel inspect <deployment id> --logs --scope jacob-matthew-rafals-projects`): `.vercelignore` listed `.git`. Vercel applies that file to deployments from GitHub as well as to CLI uploads, so the clone lost its repository ("Removed 169 ignored files defined in .vercelignore", starting with `/.git/config`). The build-skip command in `apps/web/vercel.json` then ran `git diff`, git printed its usage and exited 129, and Vercel fails a deployment on any exit code other than 0 (skip) or 1 (build). A branch's first push has no previous commit, so the command stops before it reaches git and the build runs: that is why #9 and #10 were green while #8, #11, #12 and #13 were red. Analysis item 1 above blamed a project setting; the cause was in the repo. Red: `apps/web/vercel.test.ts` runs the command against small temporary repositories, and 3 of 7 failed (exit 128 for a previous commit outside Vercel's 10-commit clone, exit 129 with no repository, and `.git` listed in `.vercelignore`). Green: 7 of 7, with 312 Vitest tests, lint and the type check clean. Fix: `.git` leaves `.vercelignore` (the CLI keeps it out of an upload by itself) and the command ends with `|| exit 1`, so a git failure means "build". Proved on Vercel with two pushes to one branch: the first built and deployed a preview, and the second, docs only, was "Canceled by Ignored Build Step" with a green check. Pull request #14, based on main, all six checks green. Not done: the merge. The open pull requests keep a red Vercel check until their branch contains the change.

## Phase 4: Review

Not started. One pull request per task, CI green, merged in the order above.

## Phase 5: Retrospective

Not started.
