# RizalAI Product Specification

Version 1.1, 2026-12-25 (1.0 was 2026-09-17). Owner-approved architecture in docs/architecture.md. Decisions in DECISIONS.md.

## 1. Purpose

RizalAI teaches Tagalog and Rizal's literature at the same time. Learners work through a skill tree of short lessons. Each lesson is a narrative vignette from Rizal's world, broken into tap-through exercises, and ends with the original passage the vignette was drawn from plus a reflection in Rizal's voice grounded in his writings.

The product is Duolingo Stories with Rizal as the story spine. Production quality, not a demo.

## 2. Audience

- First, and the audience for launch: heritage learners and foreigners who want Tagalog through a substantive cultural spine.
- Later: Filipino students who did Rizal in high school but never engaged with the text. They already speak Tagalog, so the translation drills are too easy for them and they need their own mode.

Design bias: assume the learner knows nothing. Scaffold everything, including 19th-century vocabulary a Filipino student may not know.

## 3. Non-negotiables

1. No hallucinated Rizal. Any span presented as Rizal's own words traces to a retrieved passage or the authored spine, verified by code.
2. Tagalog quality. Tagalog that reads as translated English fails, authored or generated. A fluent speaker reads every authored line aloud before it is published. The LLM is prompted with real Rizal-era passages as style context.
3. Mobile-first. If it does not feel right at 375px wide, it is not done.
4. Latency. Exercise transitions under 200ms perceived. Generated content is prefetched or streamed behind a skeleton.
5. Accessibility. Keyboard-navigable, screen-reader labels on every tap target, audio for every vignette line.
6. No em dashes in user-facing copy or comments.

## 4. MVP scope

In scope:
- Skill tree of units. Each unit 3 to 6 lessons. Each lesson 3 to 7 minutes.
- Lesson structure: 4 to 8 line vignette, then 6 to 12 exercises across four types: sentence_assembly, translate_line, listen_tap, comprehension_mc.
- XP per exercise, daily streak, hearts, spaced repetition review queue.
- "In Rizal's voice" card: original passage in Spanish, 1909 Tagalog, and English, plus a bilingual generated reflection with cited quotes.
- Anonymous sessions issued by the API with persistent progress.
- Corpus: Noli Me Tangere in three languages.

Out of scope for MVP: voice input and output, Ilokano, social features, multiplayer, fine-tuning, word_picture exercises, offline lessons, streak freezes, account linking UI, personalized reflections.

Architected for later without rewrite: voice (TTSClient and a future STTClient protocol), Ilokano (language column on every content row), the other three works (work and translator columns), word_picture (discriminated union).

## 5. Launch definition of done

The first deliverable (one playable lesson, Chapter 1) shipped with version 1.0 of this spec. This section now covers the public launch, targeted for Rizal Day, 2026-12-30.

- All 7 published lessons (Units 1 and 2) can be finished on a real phone with no blocking bug.
- Audio plays in production for every vignette line and every listen_tap exercise.
- A fluent speaker has read every authored Tagalog line aloud and approved it.
- Each lesson shows either a reviewed reflection or the original passages alone. Live reflections are not required for launch.
- A learner who finishes the last published lesson sees a clear end state, not only a locked node.
- 3 people have finished lesson 1 on their own phones without help.
- A feedback link is reachable from the home screen and the end of a lesson.

### Measuring success

- Main measure: the share of learners who start lesson 1 and finish it, counted from the progress data the API already stores. No third-party tracking.
- Second measure: the share who come back for lesson 2.

## 6. Behaviors

Written as Given, When, Then. These are the acceptance criteria and the source for test names.

### 6.1 Identity and progress

- Given a first-time visitor, when they open the app, then the API issues an anonymous session token, the browser keeps it, and the skill tree renders without a sign-up form.
- Given a learner with progress, when they reload the page, then XP, streak, hearts, and lesson completion are unchanged.

### 6.2 Skill tree

- Given the seeded content, when the tree loads, then the Chapter 1 lesson node is active and later nodes are locked.
- Given a locked node, when tapped, then a popover explains it is locked and no lesson starts.
- Given the active node, when tapped, then a popover shows the lesson title, estimated minutes, and a Start button with the XP reward.
- Given a completed lesson, when the tree loads, then its node shows as done and the next node is active.
- Given every published lesson is completed, when the tree loads, then the learner sees that more chapters are coming and is offered review.

### 6.3 Lesson runner

- Given a lesson is opened, when the runner mounts, then the whole lesson including audio URLs is fetched once and the reflection request is fired in parallel.
- Given a vignette, when the learner taps continue, then the next line reveals and previous lines dim.
- Given a vignette line with audio, when the learner taps its play button, then the line plays. Automatic playback is a later improvement.
- Given a vignette line, when the learner taps a Tagalog word, then a bottom sheet shows its English gloss. Word audio is a later improvement.
- Given an exercise, when the learner submits a correct answer, then a green feedback sheet appears, XP for the exercise is shown, and Continue advances within 200ms of tap.
- Given an exercise, when the learner submits a wrong answer, then a red feedback sheet shows the correct answer and one heart is removed.
- Given a listen_tap exercise with no audio, when the runner reaches it, then it is skipped, nothing is graded, and the lesson can still be completed.
- Given lesson 1, when the learner answers wrong, then no heart is removed.
- Given a wrong answer, when the attempt is posted, then the UI does not wait on the response.
- Given zero hearts, when the next wrong answer happens, then the runner exits to the practice-to-refill screen.
- Given the last exercise is completed, when the completion request succeeds, then the "In Rizal's voice" card shows with the cached reflection already present.

### 6.4 In Rizal's voice card

- Given a completed lesson, when the card renders, then the Spanish, 1909 Tagalog, and English passage layers are shown, each labeled, each collapsible.
- Given the reflection, when the learner toggles language, then the Tagalog and English versions swap without a network call.
- Given a quoted span in the reflection, when rendered, then it is visually distinct, and it is a verbatim substring of the cited passage.
- Given a reflection that failed validation twice, when the card renders, then only the passage layers show and no generated text appears.

### 6.5 Completion, XP, streak, hearts

- Given attempts for a lesson, when completion is posted, then the server re-grades them and total_xp increases by the sum of correct exercise XP.
- Given last_activity_date is yesterday in the learner's timezone, when a lesson completes, then streak_count increments by one.
- Given last_activity_date is today, when a second lesson completes, then streak_count is unchanged.
- Given last_activity_date is two or more days ago, when a lesson completes, then streak_count resets to one.
- Given hearts were spent 4 hours ago, when the user is read, then one heart has regenerated.

### 6.6 Review queue

- Given a completed lesson, when completion is posted, then each exercise has a review_queue row with an FSRS state and due_at.
- Given a practice-to-refill session, when 10 due items are answered, then hearts refill to 5.

### 6.7 Reflection pipeline

- Given a lesson with pinned passages, when the reflection is requested and no cache row exists, then one structured LLM call is made and the result is validated and cached.
- Given a cache row exists, when the reflection is requested, then no LLM call is made.
- Given a generated quoted span that is not a verbatim substring of its cited passage, when validated, then the row is regenerated once, and on second failure marked fallback.
- Given a rejected cache row, when the reflection is requested, then a new generation runs.

### 6.8 Corpus ingest

- Given the Noli source files, when ingest runs, then every paragraph becomes a source_passages row with work, language, translator, chapter, paragraph_index, char offsets, and license_note.
- Given ingest runs twice, when the second run completes, then no duplicate rows exist.
- Given a passage row, when embedded, then dense and sparse vectors and the model name are stored.

## 7. Data model

See docs/architecture.md section 3. Tables: users, units, lessons, exercises, source_passages, exercise_attempts, user_progress, review_queue, generated_content_cache.

## 8. Interfaces

- GET /health
- POST /session/anonymous
- GET /tree
- GET /lessons/{id}
- GET /lessons/{id}/reflection
- POST /attempts
- POST /lessons/{id}/complete
- GET /review/due
- POST /review/answer
- GET /me
- GET /audio/{key}

All endpoints except /health, /session/anonymous, and /audio require the session token as a Bearer header.

## 9. Non-functional requirements

- Exercise transition under 200ms perceived, measured in the Playwright run.
- Lesson fetch under 1s on a simulated 4G connection.
- Reflection served from cache under 300ms; cold generation is off the critical path.
- 80 percent test coverage on API and web.
- Every tap target at least 44px and labeled for screen readers.
- Works at 375px wide with no horizontal scroll.

## 10. Open items

- TTS engine, pending the bake-off.
- Judge score threshold, after the first 10 generations are hand-reviewed.
- Final LLM model for reflections, pending the blind eval. The gateway is settled (D32).

Settled since version 1.0: licensing for the Fili and the listed essays (D29), the LLM gateway (D32), and the visual direction (D40). Modern Tagalog translations of the essays and letters stay out of scope for copyright reasons (D29).
