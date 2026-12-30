# RizalAI Product Specification

Version 1.1, 2026-12-25 (1.0 was 2026-09-17). Owner-approved architecture in docs/architecture.md. Decisions in DECISIONS.md.

## 1. Purpose

RizalAI teaches Tagalog and Rizal's literature at the same time. Learners read through a table of contents of short lessons. Each lesson is a narrative vignette from Rizal's world, broken into tap-through exercises, and ends with the original passage the vignette was drawn from plus a reflection in Rizal's voice grounded in his writings.

The product is a book you learn from: Rizal's novel, opened one short chapter at a time. It takes inspiration from Duolingo (short lessons, a daily habit, quick feedback, spaced review) but does not look or play like it. Production quality, not a demo.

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
7. Its own identity. A screenshot with the logo removed should read as an old Filipino book, not as a Duolingo clone. See section 4.1.

## 4. MVP scope

In scope:
- A table of contents of units. Each unit 3 to 6 lessons. Each lesson 3 to 7 minutes.
- Lesson structure: 4 to 8 line vignette, then 6 to 12 exercises across four types: sentence_assembly, translate_line, listen_tap, comprehension_mc.
- Chapters read, spaced repetition review queue. XP is recorded but not shown on the main screens. The streak is recorded by the API but shown nowhere (D45).
- "In Rizal's voice" card: original passage in Spanish, 1909 Tagalog, and English, plus a bilingual generated reflection with cited quotes.
- A language picker at the top of every screen: the interface in English or Tagalog.
- Anonymous sessions issued by the API with persistent progress.
- Corpus: Noli Me Tangere in three languages.

Out of scope for MVP: voice input and output, Ilokano, social features, multiplayer, fine-tuning, word_picture exercises, offline lessons, streak freezes, account linking UI, personalized reflections.

Architected for later without rewrite: voice (TTSClient and a future STTClient protocol), Ilokano (language column on every content row), the other three works (work and translator columns), word_picture (discriminated union).

### 4.1 Identity: a book, not a game path

Learning ideas we keep: short lessons, one line at a time, tapping words into order, immediate feedback, spaced review.

| Duolingo signature | RizalAI instead | When |
|---|---|---|
| Winding path of round nodes | A table of contents: units as parts, lessons as numbered chapters (kabanata), a ribbon bookmark on the current one | Launch |
| Hearts and running out of lives | No lives. A mistake costs nothing and the exercise returns in review | Launch |
| Chunky buttons with a raised lip | Flat, printed buttons with an ink border | Launch |
| XP as the main reward | Chapters read is the main number; XP stays in the data but leaves the main screens | Launch |
| Green or red sheet sliding up | A margin note beside the answer, in ink, with an icon and words as well as color | After launch |
| Streak flame | Removed (D45). An oil lamp (gasera) that stays lit on the days you read is an idea for later, if the owner wants it | Removed at launch |

No mascot, no confetti, no guilt-based reminders. The look follows D40: aged paper, sepia ink, period type, engraved ornaments.

Type: Tropikal, a display face by a Filipino designer drawn from 19th-century Philippine print, for large titles only, once its license covers use in a web app and its accented letters are checked. Until then, titles stay in Old Standard TT. Story text always stays in Old Standard TT, which covers every Tagalog accent in the 1909 edition.

### 4.2 After launch, in order

1. Talk to Piso: a chat with Piso, an AI character that speaks as Rizal, shown as the one peso coin that carries his face. Every chat screen says that the answers are written by AI and are not Rizal's own words, and only a quote checked word for word against a source is marked as his (D50, D51, D54). The button shows a photograph of the coin, which flips when pressed (D52, D55, plan 018 phase E). It is opened from a round button at the bottom right of every page except inside a lesson, from the Talk page, which shows the same chat at full size, and from a button at the end of each lesson. The button and the chat window were built first, with a stand-in that calls no model (plan 023). Since 2026-12-30 they are shown to every visitor as a test version, and every chat screen says that each answer is a sample (D53, plan 027). The chatbot's first version is built and switched off (D59, plan 033): it answers from the novel and from the site's Life page, and it opens when a test set has passed and the owner says so.
2. The "after launch" rows of the identity table above.

Rules for the chat:
- Piso's coin is shown inside the chat beside the title and beside each of its answers, where it moves while it answers. Beside the round button a short greeting, "Talk to me", shows for a few seconds, once per load, until the chat has been opened on that device (D56). None of this moves under reduced motion.
- Piso is an AI character that speaks as Rizal, and every chat screen says in plain words that AI writes its answers and Rizal did not (D54, which took the place of D51's "never as Rizal"). Its own sentences are generated text and never carry Rizal's byline. Only a span that code has checked as a verbatim substring of a source_passages row is shown as his words, with its source named (non-negotiable 1).
- It answers from retrieved passages, and the learner can open the passages behind an answer. With no supporting passage, it says it does not know. The passages are the stored editions of his works and the site's own notes on his life; a note or a translation is never shown as his words (D59).
- It warns before revealing a chapter the learner has not read, and answers only if the learner agrees.
- It declines today's politics, parties, candidates and religious disputes, and harmful or unsuitable requests. Answers suit Grade 9 and 10 students.
- It answers in the language chosen in the language picker.
- It is free for learners, with limits. Starting numbers, to be tuned: 10 messages per learner per day, 50 per network address per day (a school is one address), 1,000 messages per day for the whole app, a budget of 10 US dollars a month, and a prepaid spending limit on the API key that stops everything when it runs out.
- Reaching a limit is not an error: the chat says it is resting and when it opens again. Lessons never depend on it and never have a limit.
- No message is stored and no log line contains one. Only the counts the limits need are kept.
- The round button never covers the contents page's start button or the menu at a page's foot, and at a page's end it covers no link and no button. On the front page it is there from the first screen on, and stays away only while it would lie on that screen's start button or the link under it (D58). It does not show inside a lesson.
- Before it opens to visitors it needs passage retrieval (tech debt 4 and 8), the limits, and a test set passed in full.

## 5. Launch definition of done

The first deliverable (one playable lesson, Chapter 1) shipped with version 1.0 of this spec. This section now covers the public launch, targeted for Rizal Day, 2026-12-30.

- All 7 published lessons (Units 1 and 2) can be finished on a real phone with no blocking bug.
- Audio plays in production for every vignette line and every listen_tap exercise.
- A fluent speaker has read every authored Tagalog line aloud and approved it.
- Each lesson shows either a reviewed reflection or the original passages alone. Live reflections are not required for launch.
- A learner who finishes the last published lesson sees a clear end state, not only a locked chapter.
- 3 people have finished lesson 1 on their own phones without help.
- The launch rows of the identity table in section 4.1 are built. If they threaten the date, audio comes first and the date moves before audio is dropped.
- The language picker works on every screen, and a fluent speaker has approved the Tagalog interface text.
- A feedback link is reachable from the home screen and the end of a lesson.

### Measuring success

- Main measure: the share of learners who start lesson 1 and finish it, counted from the progress data the API already stores. No third-party tracking.
- Second measure: the share who come back for lesson 2.

## 6. Behaviors

Written as Given, When, Then. These are the acceptance criteria and the source for test names.

### 6.1 Identity and progress

- Given a first-time visitor, when they open the app, then the API issues an anonymous session token, the browser keeps it, and the table of contents renders without a sign-up form.
- Given a learner with progress, when they reload the page, then chapters read and lesson completion are unchanged.

### 6.1.1 Interface language

- Given a first-time visitor outside the Philippines, when the app opens, then the interface is in English and the picker at the top shows EN.
- Given a first-time visitor in the Philippines (the browser's timezone is Asia/Manila), when the app opens, then the interface is in Tagalog and the picker shows TL. A language picked by hand always wins after that (D49).
- Given any screen, when the learner picks Tagalog, then buttons, labels, and instructions change without a reload and the choice is remembered on that device.
- Given the Tagalog interface, when a story line shows, then its English translation is hidden, and word glosses stay available on tap.
- Given an exercise that translates to or from English, when the interface is Tagalog, then its English sentence still shows, since it is the material being practiced.

### 6.2 Table of contents

- Given the seeded content, when the home screen loads, then the first chapter carries the bookmark and later chapters are locked.
- Given a locked chapter, when tapped, then a short note explains it is locked and no lesson starts.
- Given the bookmarked chapter, when tapped, then the lesson title, estimated minutes, and a Start button show.
- Given a chapter whose story was read to its end, when the home screen loads, then it shows as read and the bookmark moves to the next one, whether or not its quiz was taken (D48).
- Given every published chapter is read, when the home screen loads, then the learner sees that more chapters are coming and is offered review.
- Given the home screen, when it loads, then a short note says that the voices are AI-generated, in the interface language (D44).

### 6.3 Lesson runner

- Given a lesson is opened, when the runner mounts, then the whole lesson including audio URLs is fetched once and the reflection request is fired in parallel.
- Given a vignette, when the learner taps continue, then the next line reveals and previous lines dim. No exercise interrupts the story (D48).
- Given the last line of the story, when the learner taps continue, then a screen says the chapter is read and offers the quiz or the next chapter, the chapter is recorded as read, and the "In Rizal's voice" card shows. The quiz is optional.
- Given that screen, when the learner chooses the quiz, then the exercises run in order.
- Given a vignette line with audio, when the learner taps its play button, then the line plays. Automatic playback is a later improvement.
- Given a line is playing, when the learner taps another line or moves on, then the first stops. Two lines never play at once.
- Given a vignette line, when the learner taps a Tagalog word, then a bottom sheet shows its English gloss. Word audio is a later improvement.
- Given an exercise, when the learner submits a correct answer, then correct feedback appears and Continue advances within 200ms of tap.
- Given an exercise, when the learner submits a wrong answer, then feedback shows the correct answer, nothing is taken away, and the exercise is scheduled for review.
- Given a listen_tap exercise with no audio, when the runner reaches it, then it is skipped, nothing is graded, and the lesson can still be completed.
- Given a wrong answer, when the attempt is posted, then the UI does not wait on the response.
- Given the last exercise is completed, when the completion request succeeds, then the "In Rizal's voice" card shows again with the cached reflection already present.

### 6.4 In Rizal's voice card

- Given a completed lesson, when the card renders, then the Spanish, 1909 Tagalog, and English passage layers are shown, each labeled, each collapsible.
- Given the reflection, when the learner toggles language, then the Tagalog and English versions swap without a network call.
- Given a quoted span in the reflection, when rendered, then it is visually distinct, and it is a verbatim substring of the cited passage.
- Given a reflection that failed validation twice, when the card renders, then only the passage layers show and no generated text appears.

### 6.5 Completion, XP, streak

- Given a story read to its end, when the read is posted, then the chapter is done for that learner, no XP is given, nothing is scheduled for review, and the day counts for the streak like a completion.
- Given attempts for a lesson, when completion is posted, then the server re-grades them and total_xp increases by the sum of correct exercise XP.
- Given last_activity_date is yesterday in the learner's timezone, when a lesson completes, then streak_count increments by one.
- Given last_activity_date is today, when a second lesson completes, then streak_count is unchanged.
- Given last_activity_date is two or more days ago, when a lesson completes, then streak_count resets to one.

### 6.6 Review queue

- Given a completed lesson, when completion is posted, then each exercise has a review_queue row with an FSRS state and due_at.
- Given due items, when the learner opens review, then only due items are served and each answer updates its schedule.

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

- Judge score threshold, after the first 10 generations are hand-reviewed.
- Final LLM model for reflections, pending the blind eval. The gateway is settled (D32).

Settled since version 1.0: licensing for the Fili and the listed essays (D29), the LLM gateway (D32), the visual direction (D40), and the TTS engine (D44). Modern Tagalog translations of the essays and letters stay out of scope for copyright reasons (D29).
