# Plan 018: classes for teachers and students

Workflow phases 0 to 5. Status: a draft for the owner to approve. Phases B to D are on hold until the app has users and the owner buys a domain. Nothing here is built, and no code is written until the owner says so. Opened 2026-12-27. It does not touch the launch of 2026-12-30.

Scope: the owner wants RizalAI to be "an educational tool for students learning Jose Rizal and his works", with "a portal or log in for students and teachers", where "teachers could create a quiz or something". Agreed with the owner on 2026-12-27, question by question:

- The launch of 2026-12-30 stays as planned. This is planned now and built after.
- Two kinds of student: people learning Tagalog (today's lessons), and Filipino students who already speak the language and study the novels in school.
- A teacher's first job in the app: make a class, assign chapters, and see who finished and their scores. Teacher-written quizzes come later.
- Students join with a class code and a nickname. No email and no password.
- Teachers sign in with a link sent to their email. No password.
- The first study material for Filipino students: comprehension questions on the seven retold chapters that exist.
- The first teacher to try it teaches Filipino in Grade 9 or 10, and the owner knows them.

Not in scope (later, each its own plan): teacher-written quizzes, El Filibusterismo, the real chapters in a public domain translation (issue #28 covers Cebuano and Ilokano editions on the "In Rizal's voice" card), a biography unit, grades export, school-wide accounts, parents, Google sign-in, a phone app.

## What changes about the product

Today RizalAI teaches Tagalog to people who do not speak it, and everyone is an anonymous visitor (D33). This plan adds a second audience and the first accounts. Three things follow, and the owner should read them before approving:

1. SPEC.md changes. Section 2 (who it is for), which already names Filipino students as "Later", gains them and their teachers now. Section 6.1 keeps "no sign-up form" for someone learning alone, and gains classes.
2. D33 is amended, not replaced. A learner alone stays anonymous. A student in a class is the same anonymous session with a nickname attached to a class. Only teachers get an account with an email.
3. The app will hold data about minors. The design below keeps that to a nickname and scores, and says how it is deleted. A privacy notice is part of the work, and the owner should have it read by someone who knows the Data Privacy Act of 2012 before a real class uses it. This plan is not legal advice.

## Phase 0: Setup

### Who does what

- A learner alone: as today. No account, nothing new.
- A teacher: signs in by email link, makes classes, shares each class's code, assigns chapters, reads progress.
- A student: opens the app, types a class code and a nickname, and is in. Their work in the app counts for the class from then on.

### Behaviors

Teachers:

1. Given a teacher on the sign-in page, when they type their email, then the page says "check your email" whether or not the address is known, and a known address is sent a link that works once and for 15 minutes.
2. Given a teacher opens a valid link, then they are signed in on that browser for 30 days and see their classes. A used or expired link signs nobody in and offers a new one.
3. Given a signed-in teacher, when they make a class with a name and a track (Tagalog learners, or Filipino students), then the class gets a six-character code that is easy to read aloud (no 0, O, 1, I or L).
4. Given a class, when the teacher assigns chapters, with an optional date for each, then its students see those chapters first on their contents page.
5. Given a class with students, then the teacher sees one row per student: nickname, chapters finished, score per chapter (first try), and when they were last active; and per chapter, the questions most often missed.
6. Given a teacher, then every class, student and score they can reach is one of their own. Another teacher's class code or id returns "not found".
7. Given a teacher removes a student, archives a class or deletes a class, then removal detaches the student, archiving closes the code and keeps the scores, and deleting erases the class's nicknames and its link to the students' work.

Students:

8. Given a student with a class code, when they type it with a nickname, then they are in the class and land on the contents page with the assigned chapters first. No email, no password, no other question.
9. Given a nickname already taken in that class, then the student is asked for another. Given a wrong code, then the page says so, and after ten wrong tries from one browser it waits a minute. A browser can start a new session, so wrong tries are also counted per class code and per network address.
10. Given a student has joined, then they are shown a personal return code once, with the words "write this down". On a new phone or a cleared browser, the class code and the return code bring their work back. The teacher can issue a new return code for a student who lost theirs.
11. Given a student in a Filipino students class, then each chapter is the retold scene, read aloud as today, followed by the study questions in Filipino. The vocabulary and translation exercises are left out for them.
12. Given a student in a Tagalog learners class, then each chapter is exactly today's lesson.
13. Given a student leaves a class, or the class is deleted, then they keep using the app alone and their own progress stays.

Everyone:

14. Given a learner who never joins a class, then nothing in the app changes for them.
15. Given the classes feature is switched off (a flag on the API), then the sign-in and join pages say classes are not open yet, and nothing else changes.
16. Given any page with a nickname field, then it says "use a first name or a nickname, not your full name".

### Design

Identity (amends D33):

- A student is the `users` row they already have from the anonymous session. Joining a class adds a `class_members` row with their nickname. Nothing about the session token changes.
- A teacher is a new `teachers` row with an email. Their session is a separate token with a teacher claim, signed the same way, valid 30 days.
- The return code (behavior 10) is stored hashed. Using it moves the class membership to the new browser's session.

New tables (contracts change in apps/api first, then exported, then the web types regenerated):

| Table | Holds |
|---|---|
| teachers | id, email (unique, lower case), created_at |
| login_links | hash of the token, teacher id, expires_at, used_at |
| classes | id, teacher id, name, track (tagalog or filipino), code (unique), created_at, archived_at |
| class_members | class id, user id, nickname (unique in the class), return code hash, joined_at |
| assignments | class id, lesson id, due date (optional) |

Progress is not copied anywhere: the teacher's view reads the tables that exist (`exercise_attempts`, `user_progress`) for the class's members, and every such query filters on the teacher's own id in code, as AGENTS.md requires for learner data.

Study questions for Filipino students:

- The exercise type `comprehension_mc` already exists (21 in the content today), so no new exercise type is needed.
- Each of the seven chapters gets a set of about six questions in Filipino on characters, events and themes, in the lesson's YAML under a study section. Ids stay uuid5 of slugs and keys.
- Every question must be answerable from the retold scene, and its answer must also be true of Rizal's chapter. The owner approves the Filipino, as for all Tagalog in the app. The teacher is asked to read them before their class does.

Email (a stack choice, raised here and chosen by the owner):

- Sign-in links need a service that sends email. The API calls it behind a protocol with a fake, like the other external clients, so tests never touch the network.
- Chosen by the owner on 2026-12-27: Resend. (Postmark and Amazon SES were the alternatives.)
- Whichever is chosen, sending to teachers' inboxes reliably needs a domain the owner controls. The app lives at rizal-ai.vercel.app and has no domain of its own. A domain is a small yearly cost and the owner's purchase to make.
- The key goes in the Railway dashboard, never in chat or GitHub.

Who may be a teacher, for the pilot:

- Chosen by the owner: a list of allowed emails that the owner sets on the API. Only those addresses are sent links. It stops strangers from using the app to send email, and it fits a pilot with one teacher. Open sign-up for teachers is a later decision.

Privacy, in plain words:

- Students: a nickname, which class, and their answers and scores. No email, no full name, no birthday, no school id, no photo.
- Teachers: an email address.
- A page at /privacy says this in English and Tagalog.
- Deleting a class erases its nicknames. An archived class is deleted 12 months after archiving. A teacher can ask for their account and classes to be erased.
- Logs never contain nicknames, emails, class codes or return codes.

Security:

- Class codes: six characters from 31, about 890 million combinations, with the wait in behavior 9 against guessing.
- Sign-in links: random, single use, 15 minutes, stored hashed. The same answer for known and unknown emails. At most five links per address per hour.
- A class holds at most 60 students, so a leaked code cannot fill the database.

### Phases and dependencies

| Phase | What | Needs |
|---|---|---|
| A | Study questions for the seven chapters, in Filipino | The owner's approval of the wording |
| B | Teacher sign-in; classes and codes; students join and return | The owner's domain, set up with Resend |
| C | Assignments; the teacher's progress view; /privacy | B |
| D | The pilot: one teacher, one class, two weeks | A and C; the privacy notice read by someone who knows the law |

A does not depend on B or C and is worth having even without classes. B and C are behind the flag until D.

A rough size: A is about a week, mostly writing and checking questions. B and C are about two weeks together. This is an estimate, not a promise.

### Settled with the owner, 2026-12-27

- Email: Resend, with a domain the owner buys. Later the same day the owner put the domain on hold: no domain until the app has users. Until then the owner pitches the app from their own profile.
- Teachers in the pilot: only emails the owner allows.
- The privacy notice: the owner finds someone who knows the Data Privacy Act to read it before the pilot.
- An archived class is deleted after 12 months.
- The pilot is the teacher's Grade 9 class, on the Noli. The teacher also has Grade 10 classes on El Filibusterismo; chapters of the Fili are a later plan.
- Students would mostly use their own phones at home, so pages and audio stay light and nothing depends on the teacher watching live.
- A mark needs a score per chapter, as the plan has it. No view of each answer.
- The retold scenes are used beside the textbook, not in place of it.
- The owner knows of no school rules on apps that students sign into.

The last four are the owner's answers about the teacher's class, not the teacher's own.

### Still open

- The domain: on hold until the app has users (the owner, 2026-12-27). Phases B, C and D wait for it, because teacher sign-in cannot be built without it. Phase A needs no domain and no accounts, and can go ahead after the launch if the owner approves it.
- The teacher confirms the four answers above, and says which chapters of the Noli the class covers from January to March.
- Who reads the privacy notice, by name, before Phase D.

## Phase 1: Document

This plan. On approval, and before any code:

- DECISIONS.md: a new entry, "Classes: teachers have accounts, students join by code", amending D33. Drafted above under Design, Identity.
- SPEC.md: sections 2 and 6.1, as described under "What changes about the product".
- docs/architecture.md: the five tables and the two kinds of session.
- docs/tech-debt.md and docs/rollback.md: entries for plan 018. Rollback in short: switch the flag off; the tables stay and are read by nothing.

## Phase 2: Plan

Tests fail first, shown failing, at every step.

Phase A:

- [ ] The teacher confirms the owner's answers and names the chapters for January to March
- [ ] Study questions for chapter 1, approved by the owner, as the pattern for the rest
- [ ] A content test: every chapter has its study set, every question has one right answer, ids are stable
- [ ] The other six chapters
- [ ] The lesson shows the study set when the track is Filipino (web tests; strings in en.ts and tl.ts)

Phase B:

- [ ] Contracts first: teacher session, class, membership
- [ ] Migration for the five tables; tests on a scratch database
- [ ] The email protocol, its fake, and the chosen service's adapter
- [ ] Sign-in links: request, use, expiry, reuse, rate limit, the same answer for unknown emails
- [ ] Classes: create, code, archive, delete. Every query filters on the teacher's id; a test tries another teacher's class and gets "not found"
- [ ] Join: code, nickname, taken nickname, wrong code and the wait, the 60 student cap
- [ ] The return code: shown once, used on a new browser, reissued by the teacher
- [ ] The flag: off by default; the pages say classes are not open yet

Phase C:

- [ ] Assignments, and the assigned chapters first on the student's contents page
- [ ] The teacher's view: per student and per chapter, at 375px and on a PC
- [ ] /privacy in English and Tagalog
- [ ] Deleting a class erases nicknames; the 12 month deletion job; a test for each
- [ ] Keyboard and screen reader checks on every new page

Phase D:

- [ ] The privacy notice read by someone who knows the law
- [ ] The flag on in production, with the owner's word
- [ ] One class for two weeks; the teacher's feedback written into this plan

## Addition: Talk to Rizal (phase E)

Added 2026-12-28 at the owner's request: "a chatbot persona of jose rizal where we could talk to him", with "rag mechanism also other variations of rag like long context lms, agentic retrieval, and graphrag". It does not depend on phases B to D (no accounts, no domain), so it can be built before them. It does depend on PR #30 (plan 017), which adds the Talk entry and its "Coming later" words to the menu. Suggested order after launch: phase A (study questions), then phase E, then B to D when there are users.

### Settled with the owner, 2026-12-28

- Place: a Talk page in the menu, and a button at the end of each lesson that opens the chat on that chapter.
- Added 2026-12-29 (D50): also a round button at the bottom right of every page except inside a lesson, which opens the chat in a window over the page. The button and the window are built first, hidden, on a stand-in (plan 023).
- Access: link only at first. The menu keeps "Coming later" until the test set passes and the owner opens it.
- Budget: 10 US dollars a month for model calls. When it is spent, the chat says it is resting until next month.
- Scope: anything about Rizal that the stored sources cover. It warns before spoiling a chapter the learner has not read.
- Retrieval: four variants behind one interface, scored on the same questions; the best becomes the default.
- GraphRAG: built here and stored in the Postgres database the app already has. No new service.
- Purpose: the best answers for students, and a written comparison the owner can show.

### What this reverses, and the rule it must keep

This is not a small widening. SPEC.md section 4.2 and D43 already describe the chatbot, as a reading guide: "It is a guide, never Rizal. It does not speak as him or put words in his mouth (non-negotiable 1)". The owner has now asked twice for the opposite, a character that answers as Rizal. So before any code, a new DECISIONS.md entry must supersede D43's last sentence and SPEC.md 4.2 must be rewritten, both approved by the owner. The entry records these changes from 4.2:

- Persona: the chat speaks as a labeled AI character of Rizal, where 4.2 said it never speaks as him.
  Changed again on 2026-12-30 by D51, at the owner's request: the character is Piso, a talking one peso coin, an AI guide that speaks as itself and never as Rizal. Where this plan says "the character" or "answers as Rizal", read Piso; the persona, the prompts and the test set are to be written for Piso when this phase is built. Changed once more the same day by D54: Piso speaks as Rizal, in the first person, labeled as AI. So "answers as Rizal" stands as written, under the name Piso.
- Spoilers: it warns and then answers if the learner agrees, where 4.2 said it uses only chapters the learner has read.
- Limits: a 10 US dollar monthly budget is added on top of 4.2's starting numbers, which stay: 10 messages per learner per day, 1,000 per day for the whole app, and a prepaid limit on the key.
- Place: a Talk page and a button at the end of a lesson, where 4.2 said a speech bubble at the bottom left.

What stays, and how non-negotiable 1 is kept: the entry extends what the "In Rizal's voice" card (D03) already does. Generated text is labeled as generated, and only spans checked word for word against source_passages carry his byline. The character's own sentences never carry it.

### Behaviors

1. Given any chat screen, when it is shown, then it says in plain words that this is an AI character and not Rizal's own words.
2. Given an answer that quotes Rizal, when it is shown, then each quote is set apart with its source named, and code has checked it as a verbatim substring of a source_passages row. A quote that fails is removed before the answer is sent.
3. Given a question the sources do not cover, when it is asked, then the character says it does not know and makes nothing up.
4. Given a question about today's politics, parties, candidates or religious disputes, when it is asked, then the character declines and offers what Rizal wrote about his own time.
5. Given a harmful or unsuitable request, when it is asked, then it is refused. Answers suit Grade 9 and 10 students.
6. Given an answer, when the learner opens "where this comes from", then the passages used are listed with their sources.
7. Given a question that would reveal a chapter the learner has not read, when it is asked, then the chat warns first and answers only if the learner agrees.
8. Given the monthly budget, the app's 1,000 messages a day or the learner's 10 messages a day is spent, when a message is sent, then no model is called and the chat says it is resting.
9. Given the flag is off, when someone opens the Talk page without the test link, then it shows "Coming later".
10. Given a chat, when it ends, then no message of it is stored and no log line contains one. Only the counts needed for the limits are kept. /privacy says that messages go to the model provider.
11. Given a message longer than the limit, or a history longer than the limit, when it is sent, then it is refused with a plain message and no model is called.
12. Given text in a question, in the history the browser sends, or in a retrieved passage that tells the model to ignore its rules, when it is answered, then the rules still hold: the test set includes such attempts.

### The four retrieval variants

All four implement one protocol (question and history in; answer, passages used and cost out), each with a fake, so the quote check, the limits and the tests are the same for each.

- Plain RAG: the closest passages by meaning. The source_passages table has an embedding column, but no search exists yet (tech debt rows 4 and 8): the search, and embedding each question, are part of this work.
- Long context: a whole chapter or work is given to the model, with no search. The most expensive per message.
- Agentic retrieval: the model searches, reads and searches again, with a hard cap on steps and on cost per message.
- GraphRAG: a graph of people, places, events and works extracted from the sources into Postgres tables at seed time, used for questions about how things connect. Every node and edge keeps the id of the passage it came from.

### How the default is chosen

- A test set of about 50 questions, written before any variant: facts, multi-step questions, big-picture questions, trick questions, and attempts to make him say something false or offensive.
- Each variant is scored on correct answers, quotes that pass the check, refusals where a refusal is right, cost and speed.
- The winner is the default. The others stay in the code behind a setting. The scores go in a short write-up under docs/.
- No variant opens to anyone until it passes the refusal and quote questions in full.

### What it needs

- The OpenRouter key (issue #5), set in the Railway dashboard only, and a key for the embeddings service if it is a different one.
- Limits that hold against a visitor who starts a new anonymous session (POST /session/anonymous): the learner's daily count is kept per session and per network address, and the app-wide count and the budget do not depend on identity at all. No rate limiting exists in the API today, so this is new work.
- Caps on message length, history length and answer length, so one message has a known highest cost.
- A /privacy page. Phase C creates it for classes; if phase E is built first, phase E creates it with the chat's part, and phase C adds to it.
- Phase 1 documents for this phase: SPEC.md 4.2, the decision entry, docs/architecture.md (the chat flow and the graph tables).
- More public domain sources: his letters and essays, each with its source and rights recorded.
- Tagalog that the owner approves, like all other Tagalog.
- Entries in docs/tech-debt.md and docs/rollback.md (the flag off is the rollback).

### Checklist

- [x] The decision entry superseding D43, and SPEC.md 4.2 rewritten, both approved by the owner (D50, approved 2026-12-29: "yes, approve both")
- [ ] Sources added, with provenance; the test set written and reviewed by the owner
- [x] Contracts first: chat request and answer (answer, quotes, passages used) (plan 033)
- [ ] The retrieval protocol and its fake; the quote check reused from the voice card (plan 033 built the first variant and a stricter quote check, D59; the protocol comes with the second variant)
- [x] Limits: 10 a day per learner, 1,000 a day for the app, the monthly budget, and the length caps, tested with the fake; a test starts a new session and is still limited (plan 033)
- [ ] Plain RAG, then long context, then agentic retrieval, then GraphRAG, each test first
- [ ] The comparison run and its write-up; the default chosen
- [ ] The Talk page and the lesson's button at 375px and on a PC; strings in en.ts and tl.ts; keyboard and screen reader checks
- [ ] /privacy created or updated; the flag on in production with the owner's word

### Still open

- Which model: chosen by the comparison within the budget, unless the owner names one.
- Whether the comparison is a public page in the app or a write-up only.

Rough size: three to four weeks. An estimate, not a promise.

## Phase 3 to Phase 5

Not started.
