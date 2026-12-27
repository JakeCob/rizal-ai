# Plan 015: audio with VoxCPM2 (plan 014 task B)

Workflow phases 0 to 5. Status: built and reviewed; waiting on the owner (listening verdict, Tagalog, storage choice, production). Opened 2026-12-25. This is task B of plan 014, grown large enough to need its own plan. Builders: Claude Code agents, each tests first. The design was read by five reviewers and each finding checked by a second agent before any code was written; what changed is in the Phase 0 record at the end.

Scope: every vignette line and every listen_tap transcript (70 lines) gets a clip that plays in production, in voices the owner chose by ear (two for the characters and, since 2026-12-26, a third for the narrator), with a visible note that the voices are AI-generated.

Not in scope: automatic playback, word audio, a playing indicator, a third character voice, respelling or style overrides for pronunciation (see "Not built").

Branches, all local until the owner asks for a push:

| Branch | Holds | Based on |
|---|---|---|
| feat/audio-api | API, content, the clips, operational docs | feat/language-picker (#13) |
| feat/audio-player | the shared web player | feat/language-picker (#13) |
| feat/audio-note | the AI audio note, its strings, one layout baseline | feat/language-picker (#13) |
| docs/plan-014-audio | this plan, D44, SPEC and plan 014 edits | docs/plan-014-launch (#9) |

Three code pull requests instead of one, so that neither the note's Tagalog approval nor its layout baseline can hold back audio. This departs from plan 014's "one pull request per task" on purpose.

## Phase 0: Setup

### What the owner decided

- 2026-12-25, by ear, from a listening page: "VoxCPM2 Tagalog: passes, use it. Male voice to keep: Take 2. Female voice to keep: Take 2. No clips ticked as off."
- From the handoff: a VoxCPM engine in `apps/api/src/rizalai/audio/engines.py` beside the others; the bake-off names files by voice; one Audio element so two taps do not talk over each other; render all 70 lines, listen to every one, upload. Describe a voice, never clone a real person. Add a short note in the app that the audio is AI-generated. Keys never go in chat or GitHub. No push unless asked.

### What was measured on 2026-12-25

1. VoxCPM2 (openbmb/VoxCPM2, Apache-2.0) renders on the VPS CPU in float32: about 6 seconds of compute per second of speech, about 15 GB of memory, one model at a time. voxcpm 2.0.3 on torch 2.16 needs a stand-in for `torch.jit.script`, a float32 copy of the model config, and `torch.manual_seed` before each call.
2. A first render of all 70 lines with the two chosen voices: 398 seconds of speech. Whisper large-v3 heard every clip at 0.97 or better against its text; 49 of 70 word for word, the rest spelling variants (teniente, yan, niyo).
3. Three of the 70 first takes lose the end of their last word, all in noli-the-town: b2 ("bayan") and b5 ("kinabukasan") stop dead, and b7 ("tumatawa") loses its final vowel. The model's stop flag fires early; its own retry only catches clips that run too long. Whisper's last word differs from the text's last word in exactly these three. A level rule finds the same three and no other among 100 clips (the 70, one retake, and 29 lines rendered in the other voice): in each, the voice is still at about the clip's average level 12 ms before it goes quiet, where the loudest clean ending is 6.7 dB below it. Take 2 of each line is complete.
4. A render is repeatable: the same line, seed and thread count gave identical samples; with 16 threads the largest difference was 1 in 32,768 and with 8 threads 72 in 32,768, at the same length. So a take is the same sound every time, not the same bytes on every machine.
5. Raw clips differ in loudness by 11.6 dB (-29.5 to -17.9 LUFS), and the male voice has spikes 1 to 2 ms long, up to 9 dB over full scale once leveled (one recurring half-millisecond shape, in 25 of the 34 male clips and in none of the female ones, so retakes will not remove it). The leveling rule used for the audition clips (gain capped 6 dB past the ceiling, then a limiter) leaves the male voice 1 to 5 dB quieter than the female one across the 70 lines. A plain gain to -16 LUFS followed by a hard ceiling at -3 dBFS puts all 70 between -17.0 and -16.3 LUFS and alters a median of 6 ms of sound per male clip; the limiter alters 290 ms. Two of the 29 other-voice clips still decoded above full scale as MP3 (by 0.2 and 0.6 dB); with the ceiling one or two dB lower they do not.
6. No request had ever reached the production bucket. From inside the production container every S3 call (head, get, list) is refused with `SignatureDoesNotMatch`, with any region and either URL style. The bucket variables on the API service are wrong or stale.
7. `railway ssh ... -- rizalai bootstrap --dry-run` works from the VPS with a key that is already registered, and writes nothing.
8. The existing layout baselines pass unchanged on the VPS (28 end-to-end tests), so a baseline made there is likely to match GitHub's runner. It is still confirmed on the runner after the first push.
9. All 14 listen_tap transcripts are cut from exactly one beat of their own lesson when compared as whole words without case or punctuation. 13 follow that beat directly, so a line still playing would read out the answer.
10. Apple's guidance and WebKit's bug tracker agree that Safari on iPhone does not play media from a server that answers a Range request with 200. The route answers 200 to everything today.
11. The repo is public, and docs/deploy.md prints the address of the database's public TCP proxy, which still accepts connections. Not part of this plan, raised with the owner as a launch gate.

### Decisions

**1. Approved clips are content.** The 70 MP3s are committed under `content/audio/`, named by key, and ship in the API image like the lesson files. They are the only artifact with the owner's listening time in them, so they live in git, not in a scratch folder or a bucket without versions. The local audio store reads that folder by default. Production serves them from the image with `AUDIO_STORE=local`; no bucket is on the launch path and no key leaves Railway. The S3 store stays in the code, unproven (tech debt), and `bootstrap --audio` copies the clips into whatever store is configured, so moving to a bucket later is a setting, not a rewrite. Serving from the image instead of the bucket is a change to D12 and D37: D44 records it as proposed and the owner decides.

**2. Casting lives in one content file, outside the lesson contract.** `content/audio.yaml` names the engine, the narrator's voice, the voices with their reference clips, a voice for each speaker, and per-line overrides. A voice field on beats would be a contract change and a new version of every lesson that sets it.

```yaml
engine: voxcpm
narrator: tagapagsalaysay
voices:
  lalaki: {clip: voices/lalaki.wav, sha256: "<64 hex>"}
  tagapagsalaysay: {clip: voices/tagapagsalaysay.wav, sha256: "<64 hex>"}
  babae: {clip: voices/babae.wav, sha256: "<64 hex>"}
speakers:
  Ibarra: lalaki
  Kapitan Tiago: lalaki
  Tenyente: lalaki
  Kapitan Tinong: lalaki
  Padre Damaso: lalaki
  Matandang alila: lalaki
  Tagapaglibing: lalaki
  Leon: lalaki
  Matandang bangkero: lalaki
  Maria Clara: babae
  Tiya Isabel: babae
  Sinang: babae
  Mga bata: babae
lines:
  noli-the-town/ex7: {take: 7}   # ends in "gubat": takes 1 to 6 are refused by the cut-off check
  noli-fishing/b5: {take: 2}     # take 1 is cut off
```

Rules, in `apps/api/src/rizalai/audio/casting.py`:

- A beat with a speaker takes that speaker's voice. A speaker missing from the table is an error that names the speaker. A beat with no speaker takes the narrator's voice.
- A listen_tap takes the voice of the beat it is cut from: the beat of the same lesson whose words contain the transcript's words as a whole-word run (casefold, anything that is not a letter, digit or apostrophe becomes a space). One match decides. With several, the beat whose `exercise_after` names the exercise decides, else it is an error. No match is an error.
- `lines` keys are `<lesson slug>/<line id or exercise key>`. An override may set `take` (1 or more) and `voice`. A voice override skips the matching rule. A key that names no line is an error, so stale overrides cannot rot.
- Errors, each naming the offender: an unknown voice anywhere, a voice name outside `[a-z0-9-]+`, a take below 1, a missing clip path or checksum for a voxcpm voice, a line id used by both a beat and an exercise in one lesson, a `|` in a line's text.
- The reference clips are committed as `content/voices/lalaki.wav` and `content/voices/babae.wav` (the two take 2 clips the owner chose, 1.2 MB together) and, since 2026-12-26, `content/voices/tagapagsalaysay.wav` for the narrator, with `content/voices/README.md` giving their provenance: model, the written description, seed, date, license, and that no real person's voice was used. A unit test checks each file against its checksum.
- Defaults that are the owner's to change: narration in the narrator's own voice (first planned in the women's voice, which kept the same voice across 14 of the 33 speaker changes between neighboring beats; the owner asked for a narrator who cannot be mistaken for a character, see "The narrator's own voice" below), the boys' shout in the female voice (nearer to children than a grown man), and noli-signs-of-storm ex8 (Ibarra's shout quoted inside narration) in the narrator's voice, as the learner just heard it.
- The test fixture content has its own `audio.yaml` with `engine: fake`.

**3. The engine.** In `engines.py`:

- The protocol gains a take: `synthesize(self, text: str, take: int = 1) -> bytes`. A take is another rendering of the same line.
- `FakeTTS` mixes its voice and the take into its tone.
- `VoxCPMTTS(voice, clip, sha256, synth=load_voxcpm, encode=to_mp3)`, name `voxcpm`, MP3 out. Constructing it loads nothing and reads nothing, so keys can be computed where there is no model. Its `voice` (the string hashed into keys) is `<name>-<first 8 of the clip's sha256>`, so a new reference clip gives new keys.
- `synthesize` refuses text that starts with "(" (the model reads a leading parenthesis as a voice description), checks the clip against its checksum, seeds with `voxcpm_seed(text, take) = int.from_bytes(sha256(f"{take}|{text}".encode()).digest()[:4], "big")`, asks the model, refuses a clip that is cut off at the end (the error says to add a take), and returns the encoder's MP3.
- The model sits behind `Synth` (`sample_rate`, `speak(text, clip, seed) -> bytes` of mono float32 PCM), so tests inject a fake. The real one is loaded once and shared by every voice: the `torch.jit.script` stand-in, the float32 config copy under `~/.cache/rizalai/`, CPU, `cfg_value=2.0, inference_timesteps=10, normalize=False, retry_badcase=True`. `pcm_bytes(wav)` turns the model's array into bytes without numpy and refuses anything that is not one-dimensional float32.
- `is_cut_off(pcm, rate)`: the level of the 10 ms that end at each millisecond, in dB relative to the whole clip. The speech ends at the last millisecond where that level is above -20 dB. The clip is cut off when the level reached -4 dB or more in the 12 ms before that: the voice was still loud when it stopped. On 100 rendered clips it flags exactly the three whose last word Whisper heard differently (their levels are +3.3, +2.2 and -0.1 dB; the loudest clean ending is -6.7). Of 485 cuts made on purpose in clean clips at a loud moment it catches 482; of 485 made at any moment of the speech it catches 355, because a clip cut during a quiet sound looks like a word that ends in a stop. So it is a net for the common failure, and Whisper's last word is the second net.
- `MMSTTS` and `XTTS` are deleted, with `XTTS_SPEAKER_WAV` (tech debt 14 orders it; MMS is CC BY-NC, XTTS has no Tagalog, and MMS would otherwise load in the render environment). `GoogleTTS` stays as it is apart from the take argument: nobody has credentials to prove a change.
- `voice_engines(casting, content_dir)` maps each casting voice to an engine. `available_engines(settings, casting, content_dir)` lists fake, the VoxCPM voices when `voxcpm` is installed and the clips exist, and Google when credentials exist; only the bake-off uses it. `engine_by_name` and the `TTS_ENGINE` setting go: the engine is named in `content/audio.yaml` and nowhere else.
- voxcpm and torch stay out of `pyproject.toml` and `uv.lock` (169 packages). `apps/api/requirements-render.txt` pins the environment that rendered the clips; the README says to install it in a venv outside the project's, with `pip install -e apps/api`, and to run `rizalai render-audio` from there.

**4. Leveling and encoding.** `apps/api/src/rizalai/audio/encode.py`, `to_mp3(pcm, rate, run=subprocess.run)`:

1. Refuse empty input. Measure integrated loudness with ffmpeg's `loudnorm=print_format=json`; a silent clip (a measurement that is not finite) is an error.
2. One gain to -16 LUFS, then a hard ceiling (`asoftclip=type=hard:threshold=0.708`, which is -3 dBFS), a 10 ms fade at the end, and 150 ms of silence after it.
3. Mono, 48 kHz, libmp3lame at 128 kbit/s (the bitrate the owner approved), no Xing frame (`-write_xing 0`, so a pipe and a file give the same bytes), bitexact flags, and the tag `comment=AI-generated speech (VoxCPM2)`.
4. Measure the MP3. When its true peak is above full scale, encode again with the ceiling at -4 and then -5 dBFS, and refuse the clip if that is not enough. Refuse it too when it lands more than 1.5 dB from -16 LUFS.

ffmpeg is needed to render, not to serve. `run` is injected so the parsing and arithmetic are tested without ffmpeg, against loudnorm output captured from the real program; one test runs the real ffmpeg and is skipped (and reported as skipped) where it is missing.

**5. Keys and takes.** `audio_key(engine, voice, text, ext, take=1)` is unchanged for take 1; another take adds `|take=N` to the hashed string. A replaced clip therefore always has a new URL, which the year-long immutable cache header needs. `render_lines` goes; `render_cast` is the one loop.

**6. Publishing.** Render, listen, commit, deploy, then one guarded command.

- `rizalai render-audio [--out DIR]` renders every cast line that has no clip yet into a folder (`<content dir>/audio` by default) and nothing else: it never reads `AUDIO_STORE` and never touches a database. A line that fails (a cut-off ending) is reported with the fix and the run goes on; the exit code says whether any failed.
- `rizalai bootstrap --audio` computes the 70 keys from the casting file, refuses (database untouched) unless every clip is in `<content dir>/audio`, copies any the configured store lacks, refuses when the store holds other bytes under one of the keys, and then runs the normal guarded bootstrap with the URLs. It also refuses to write a local audio URL into a database that is not local. With `--dry-run` it reports and writes nothing.
- `rizalai bootstrap --clear-audio` sets every line back to silent, through the same guarded path. This is the way back when clips cannot be played: a listen_tap without audio is skipped.
- A plain `bootstrap` keeps the URL of every line whose text is unchanged, as today, and now refuses (rolled back, nothing written) when a line that had audio would lose it, unless `--allow-audio-loss` is given. Every bootstrap that reaches the seed step has an audio line: how many lines have a URL, how many were set, and each one dropped.
- The store is asked before the lock and before any transaction; the seed gets a plain lookup.
- `rizalai smoke --audio`: every beat and listen_tap of every published lesson has a URL under the API's own `/audio/`, and each answers a `Range: bytes=0-1` request with 206, a `Content-Range`, two bytes and an audio type; the first is also fetched whole and must answer 200.
- No upload command. The handoff's "upload" becomes commit and deploy; nothing with a production key runs on the VPS.

**7. The route.** `GET /audio/{key}`: the store is read in a thread (closes tech debt 28). One byte range is honored (206 with `Content-Range`; an end past the clip is clamped; a suffix longer than the clip is the whole clip); a start at or past the end and `bytes=-0` get 416 with `Content-Range: bytes */len` and no cache header; a malformed or multi-part header is ignored (200). Every 200 and 206 carries `Accept-Ranges: bytes` and a strong `ETag` (the key); a 416 carries `Accept-Ranges` and `Content-Range`, so Chrome can cache a 206; `If-Range` that does not match means the whole clip. The content type comes from the key's extension.

**8. The web player.** `apps/web/lib/audio/player.ts`, a plain module: one element for the whole app, made on the first tap and never at import (server rendering has no Audio). `play(url)` pauses, sets `src` when the url changed or the element reports an error, otherwise rewinds, then plays and swallows a rejected promise, a thrown error and a missing return value. A rejected promise changes nothing else: pausing or changing the source rejects the pending promise of the clip before, and treating that as a failure would make an impatient second tap reload the clip. `stop()` pauses. Both runner components call it and stop when they unmount, so a line cannot read out the answer to the exercise built on it. The line button gets a pressed and a focus style and a 44px hit area without moving its 36px box. No layout baseline moves in this branch, and the gate proves it.

**9. The AI audio note.** One paragraph at the foot of home, above the feedback link, with one string in `en.ts` and `tl.ts`. English: "The voices here are AI-generated, not recordings of real people." Tagalog, pending the owner's approval: "Gawa ng AI ang mga boses dito, hindi boses ng totoong tao." It moves one layout baseline (01-tree), made on the VPS and confirmed on GitHub's runner after the first push. The service worker cache name goes from v7 to v8 with its pinned test. The note must be live before the launch post; if the language picker (plan 014 F) is cut, it becomes a plain English line.

**10. Not built, and why.**

- A respelling (`say`) or style override: nothing shows either one moves Tagalog stress in this model, and the machine check found no word that needs it. The levers for a line the owner rejects are another take, then rewording the line. Built only if listening shows the need.
- A second Google voice: no credentials exist, so nothing could be proven.
- An upload command and a bucket round trip: see decision 1.
- A recipe id in the key: no client has cached a clip yet. Changing render settings after publication needs a new voice suffix (tech debt).
- A playing indicator, a stop control, an announced failure: each moves two layout baselines. Tech debt rows.

### Behaviors

Casting and keys:
1. Given the casting file, when a beat has a speaker, then it is cast in that speaker's voice; with no speaker, in the narrator's.
2. Given a speaker the casting file does not list, when lines are cast, then it fails and names the speaker.
3. Given a listen_tap, when it is cast, then it takes the voice of the one beat that contains its words; with several such beats the one that leads into the exercise; with none it fails and names the exercise.
4. Given an override, when lines are cast, then its take and voice apply to that line; an override that names no line fails and names itself.
5. Given the real content, when it is cast, then 56 beats and 14 listen_taps get a voice, and all 70 keys differ.
6. Given a second take of a line, when its key is computed, then it differs from the first take's key, and the first take's key is what it was before this plan.
7. Given the real content and casting, when the test suite runs, then every cast key has a clip in `content/audio`, and each reference clip matches its checksum.

Engines and encoding:
8. Given two voices of one engine, when the bake-off runs, then it writes one file per voice per line, named by engine and voice.
9. Given the VoxCPM engine, when it is constructed, then no model is loaded and no file is read.
10. Given the VoxCPM engine with a fake model, when a line is synthesized, then the model gets the text, the reference clip and the seed for that text and take (the first content line at take 1 gives 889665100), and the result is the encoder's output.
11. Given a reference clip that does not match its checksum, when a line is synthesized, then it fails before the model is called.
12. Given text that starts with a parenthesis, when it is synthesized, then it is refused.
13. Given a clip that ends at full level, when it is checked, then it counts as cut off and the engine refuses it; a clip that fades out passes.
14. Given the model returns something that is not one-dimensional float32, when it is converted, then it is refused.
15. Given a measured loudness, when the gain is computed, then it is the difference to -16 LUFS; empty or silent input is refused; an MP3 that lands more than 1.5 dB off is refused.
16. Given ffmpeg is installed, when a quiet tone is encoded, then the result starts with an ID3 tag, carries the label, has no Xing or Info frame, and measures within 1.5 dB of -16 LUFS.

Rendering and publishing:
17. Given cast lines and a folder, when they are rendered, then each missing clip is written under its key, existing ones are skipped, and a line whose engine refuses is reported while the rest are rendered.
18. Given a clip written to the local store, when the write is interrupted, then no file is left under the final name.
19. Given a store missing one cast clip and a clips folder that has it, when audio is planned, then the clip is copied; when the folder lacks it, then planning reports the line and nothing is written to the database.
20. Given a store that already holds other bytes under a cast key, when audio is planned, then it reports the line and copies nothing over it.
21. Given a local audio URL and a database that is not local, when audio is planned, then it is refused.
22. Given all clips present, when the bootstrap runs with the audio source, then every beat and listen_tap gets its URL, and the summary says how many were set.
23. Given audio is published, when a plain bootstrap runs with unchanged text, then every URL is kept.
24. Given audio is published and one line's text has changed, when a plain bootstrap runs, then it refuses, names the line and writes nothing; with the allow flag it goes through and the summary names the dropped line.
25. Given audio is published, when the bootstrap runs with clear-audio, then no line has a URL.
26. Given a bootstrap in dry-run mode with audio, when it runs, then it reports what it would copy and set, and writes nothing.

The route and the smoke check:
27. Given a slow store, when a clip is being fetched, then `/health` still answers.
28. Given a Range request, when a clip is fetched, then the answer follows the table in decision 7, row by row.
29. Given no Range, when a clip is fetched, then it is 200 with Accept-Ranges, the ETag and the year-long cache header; a well-formed key that is missing is 404.
30. Given a running API, when smoke runs with the audio check, then it fails if any line of a published lesson has no URL, a URL outside the API's own audio path, or a URL that does not answer a range request with two bytes of audio.

Web:
31. Given a line is playing, when the learner taps another, then the first stops before the second starts, on one element.
32. Given a clip is still loading, when the learner taps the same line or another line, then nothing throws, nothing is loaded twice without need, and the last line tapped is the one remembered.
33. Given the element reports an error, when the learner taps again, then the clip is loaded again.
34. Given playback is refused or the browser has no Audio, when the learner taps play, then nothing throws and the button can be tapped again.
35. Given a clip is playing, when the learner leaves the story or the exercise, then it stops.
36. Given the line button, when it is rendered, then its hit area is at least 44px and its box is unchanged.
37. Given either language, when home is shown, then the AI audio note is shown in that language.

### Tasks, order and ownership

| Task | What | Branch | Depends on |
|---|---|---|---|
| B0 | This plan, D44 as proposed, plan 014 and SPEC edits | docs/plan-014-audio | nothing |
| B1 | Casting, engine, encoder, keys and rendering, content files and fixtures | feat/audio-api | B0 |
| B2 | Seed source, bootstrap flags and summary, planning, CLI, smoke, settings, operational docs | feat/audio-api | B1 |
| B3 | The route: thread, ranges, ETag | feat/audio-api (own worktree, merged after B2) | B0 |
| B4 | The shared player and the two components | feat/audio-player | B0 |
| B5 | The note, its strings, the baseline, the service worker name | feat/audio-note | B0 |
| B6 | Review of all branches, fixes | all | B1 to B5 |
| B7 | Final render through the engine, machine checks, the owner listens, retakes, clips committed | feat/audio-api | B2, B6 |
| B8 | Push, pull requests, merge, deploy, `bootstrap --audio`, smoke, phone | production | the owner |

Rules that keep every commit green: B1 leaves `engine_by_name`, `render_lines`, the tuple audio source and `TTS_ENGINE` alone, and B2 removes them in the commit that rewrites `cli.py` and `seed.py`. `FakeTTS()` with no arguments and `key_for(engine, text)` keep working, and only B3 touches `routes.py` and `test_audio_route.py`. Whoever changes `config.py` changes both `.env.example` files in the same commit.

The owner's listening does not wait for the build. The first-pass clips use the same voices, seeds and takes as the engine will, so a listening page went out on 2026-12-25 with all 70 lines, the 26 narration lines and the children's shout in both voices, and two casting questions; when the engine has rendered the final files, each is compared with the clip that was heard, and the owner hears again only those that differ. The machine checks on every final clip are the cut-off rule, the loudness and peak of the MP3, and Whisper's last word against the text's last word (run by hand in the render environment, since Whisper is not a dependency of the app).

The lesson text is frozen before the final render: a text change after it means a new clip, a new listen and a new publish for that line, and a new version of the lesson, which drops its reviewed reflection.

## Phase 1: Document

Tech debt closed: 14 (losing adapters removed), 28 (blocking route). Row 6 (no audio) closes in the commit that records the production smoke pass, not before.

New tech debt rows:
- The S3 store has never worked against the real bucket; the production bucket variables were refused on 2026-12-25. Before audio moves back to a bucket: fix the variables, add timeouts and an addressing style to the client, prove one round trip, and never add a lifecycle rule to the bucket.
- The render environment (voxcpm, torch) is installed by hand from `requirements-render.txt`.
- Two voices for thirteen speakers (the narrator has a third, its own), and adjacent speakers often share one.
- Changing render settings after publication needs a new voice suffix, or cached clips stay.
- No respelling or style control for a mispronounced word: the cures are a retake or rewording.
- The cut-off check is a heuristic tuned on 100 clips, and the Whisper last-word comparison is a manual step of the render checklist.
- The male voice carries a recurring half-millisecond spike that the ceiling flattens; nobody has compared it by ear with and without.
- iPhone Safari does not keep media in its HTTP cache, so every load of a clip is a probe plus a data request; with a bucket behind the route each would be a full read.
- Chrome retries a failed media load about 30 times before the element reports an error (33.5 s measured), and the play button shows nothing in that time.
- The Google adapter has never run with credentials.
- A playing line cannot be stopped except by leaving the screen, a failed play is silent, and Enter after a click on a play button replays the clip.
- The end-to-end tests do not exercise audio: fixtures have no clips, and the test browser is not Safari.
- Web deploys from the CLI upload `content/`, clips included, which the web build never reads.

Rollback (docs/rollback.md, written as cases):
- A wrong clip or casting: fix or revert, deploy, `bootstrap --audio`. Never overwrite a clip under its key; add a take.
- Audio off: `bootstrap --clear-audio`. The clips stay. `bootstrap --audio` restores them.
- The API image rolled back to one older than this plan: URLs in the database stay but its route has no ranges, so iPhones go silent; clear audio first, and never run that image's `render-audio`, which seeds with no lock and no guard.
- Web: revert, bump the service worker cache name, deploy.
- `AUDIO_BASE_URL` is stored in every URL, so a domain change needs `bootstrap --audio`.

Production runbook (docs/deploy.md section 3, step 4):
1. Once: set `AUDIO_STORE=local` on the API service and leave `AUDIO_LOCAL_DIR` unset. Clips are then served from the image.
2. Merge and deploy the web player first. It is safe without audio: buttons stay disabled and listening exercises stay skipped.
3. Merge and deploy the API branch. Check that the container runs the commit the clips were rendered from (the bootstrap prints it).
4. `railway ssh ... -- rizalai bootstrap --audio --dry-run`, read the audio line, then run it without `--dry-run`. Do it when no tester is in a lesson: an open lesson would score its two newly playable listening exercises as missed, once.
5. `rizalai smoke --base-url ... --origin ... --audio`.
6. On an iPhone: tap a line; tap another while it plays; tap the same line twice quickly; tap a line and continue into the exercise; lock and unlock, then tap; tap in airplane mode, go back online, tap again; ringer switch on silent.
7. After launch, `bootstrap --audio` is the standing command after any content change. A changed line needs its clip rendered, heard and committed first.

Never: `rizalai render-audio` inside the container, `railway variables`, `railway run env` or `railway bucket credentials` in a shared or agent terminal, a lifecycle rule on the bucket.

## Phase 2: TDD plan

Red first, per task:

- **B1:** casting tests on the fixture content and on the real content (behaviors 1 to 5 and 7); key tests (6); bake-off file names (8); the engine with a fake model (9 to 14); the cut-off check on synthetic PCM; the encoder with a fake `run` and with the real ffmpeg (15, 16); rendering into a temporary folder (17); the atomic local write (18).
- **B2:** planning tests with two local stores (19 to 21); bootstrap tests for the audio source, the kept URLs, the refusal on loss, clear-audio and the dry run (22 to 26); the two existing tests that pass a tuple as the audio source rewritten to the callable; a smoke test with a stub API for the audio check (30); a settings test that production needs a public `AUDIO_BASE_URL` with either store.
- **B3:** a slow store built on two `threading.Event`s that fails against today's blocking route without hanging (27); the range table (28); the plain answer and the 404 (29).
- **B4:** a fake Audio that keeps `play()` pending, rejects with AbortError on `pause()` and on a new `src`, and exposes `error`; player tests for behaviors 31 to 34; one click test and one unmount test per component (35); the class test (36). The layout gate runs unchanged and must pass.
- **B5:** the string exists in both files and differs; home shows it in both languages (37); the pinned cache name test.

### Checklist

- [x] B0. Plan, D44 (proposed), plan 014 and SPEC edits: architect
- [x] B1. Casting, engine, encoder, rendering: builder, reviewer
- [x] B2. Publishing: builder, reviewer
- [x] B3. Route: builder, reviewer
- [x] B4. Shared player: builder, reviewer
- [ ] B5. AI audio note: builder, reviewer, owner approves the Tagalog
- [x] B6. Review and fixes
- [ ] B7. 70 final clips rendered, machine-checked and committed; owner has heard every one
- [ ] B8. Pushed, merged, deployed, published, smoke green, phone checklist done: owner

### What only the owner can do

1. Listen to all 70 clips and answer the casting questions on the listening page.
2. Approve the Tagalog of the note, and its place at the foot of home.
3. Say whether production serves the clips from the image (`AUDIO_STORE=local`, recommended) or from the bucket (then the bucket variables have to be fixed first).
4. Ask for the pushes, merge #14 and #10 to #13, then the audio pull requests, in the runbook's order.
5. Turn off the database's public TCP proxy, or say why it stays.
6. Play a lesson on an iPhone once audio is live.

## Phase 0 record: what the review changed

Five reviewers (API fit, operations, iPhone and web, scope, requirements), 85 findings, each checked by a second agent. The larger changes:

- Rendering no longer writes to "the configured store", and no command uploads: with bucket variables on the VPS the first retake would have gone live unheard.
- Clips are committed and ship in the image. The first real request to the bucket was made during the review, and it failed.
- The leveling rule was measured on all 70 clips and replaced; the bitrate went back to the 128 kbit/s the owner approved.
- A check for clips that stop early, after three were found (the third only by comparing Whisper's last word with the text).
- Overrides are keyed by lesson and line id. Keyed by the full text, 48 of 70 lines did not survive YAML's inline form.
- The engine is named in one place. `TTS_ENGINE=fake` in a copied `.env` would have rendered and published 70 tones with a success message.
- A plain bootstrap can no longer drop audio quietly, audio can be turned off, and the summary counts audio.
- The player no longer treats an interrupted play as a failure; a faithful fake Audio showed three cases the simple design got wrong.
- Three pull requests, the note off the audio path, the web player deployed before any URL is seeded.
- Cut: the second Google voice, respellings, the recipe id, the upload command, a separate note component.

## Phase 3 record

Built on 2026-12-25, tests first. Four branches, all stacked: `feat/audio-api` (#18), `feat/audio-player` (#15) and `feat/audio-note` (#16) on #13, and this docs branch (#17) on #9. CI is green on all four, including the home layout baseline on GitHub's runner.

What was built, against the tasks:

- B1 (casting, encoder, engine, rendering): as planned. MMS and XTTS are removed.
- B2 (publishing): as planned, with `smoke --audio` and the runbook in docs/deploy.md.
- B3 (route): one byte range, ETag, If-Range, the store read in a thread. The key is matched with `fullmatch`, because `$` lets a final newline through and the key is now echoed in a header.
- B4 (shared player): one Audio element for the app; both components stop it on unmount; the line button has a 44px hit area on an unchanged 36px box.
- B5 (note): one line above the feedback link, both languages, service worker cache v8. The Tagalog still needs the owner's approval. Its top padding is 12px, not the 24px first written, because the contents list already ends with 32px.
- B7 (clips): 70 MP3 files, 6.6 MB, committed under `content/audio/`, rendered by the product engine with `OMP_NUM_THREADS=12`, plus a test that every cast line has a clip, that no clip is unused, and that each is a labeled MP3. The box stays unticked until the owner has heard every line.

Red first: each builder ran its new tests before the code and kept the failing output. The proofs name the test, the command and the failure for casting, the encoder, the engine, keys and rendering, the seed source, publishing, bootstrap, the settings, the command line, the smoke checks, the route (slow store, ranges, If-Range, the newline key), the player (import, skeleton, today's behavior), the two components, the note (strings, home, cache name), the cut-off fix and the committed clips. They are not in the repo: they were kept in the build session's scratch folder.

Not red first, said plainly: tests that pin behavior that already held (a button with no clip plays nothing, a missing key is 404, the first take's key is unchanged, the counts 56, 14 and 70, five of the six command-level bootstrap tests, the smoke run against the real route, which was written after the route). Those were checked by breaking the code on purpose instead: 31 breakages of the route, 34 of the player and its components, about 160 of the API's audio modules, and 6 of the cut-off rule. One survived by design and was then removed with the rule it belonged to.

What changed while building:

- The cut-off rule was replaced twice. The tail rule in the first brief missed the third clipped take; a frame rule could miss a stop that falls between frames; the shipped rule follows the level every millisecond (decision 3).
- The encoder lowers its ceiling for a clip whose MP3 would pass full scale (decision 4, step 4). Two of the 97 rendered clips need it.
- The final clips are the same takes as the ones on the listening page, but not the same bytes. The page's MP3s were encoded from 16-bit files, and the engine hands the encoder the model's float samples. Each final clip has the same length as its page clip and differs from it by about as much as two MP3s of inputs one 16-bit step apart differ from each other (22 to 44 dB down, measured per clip).

Machine checks on the 97 final clips (the 70, plus the narration and the children's shout in the other voice): none refused by the cut-off rule; -17.2 to -16.3 LUFS; highest true peak -0.07 dBTP; every file labeled; Whisper's last word matches the line's in all 97. Whisper heard another word in four of the shipping 70 (noli-ibarra-arrival b7 "Ibarra", noli-azotea b5 "naaalala", noli-the-town b6 "pinaderan", noli-fishing ex2 "buwaya"); the listening page points the owner at each.

The narrator's own voice (2026-12-26, after the first 70 clips):

- The owner listened and asked that narration not share a voice with any character, so a listener can tell the two apart. The narrator became a third voice, `tagapagsalaysay`: first an older man, then, by the owner's choice, a woman described as "A Filipino woman in her fifties, a radio drama narrator, low rich voice, measured formal pace" (take 1, seed 721). Like the other two it was described in words and never cloned from anyone.
- The 26 narration lines were rendered again in that voice; the 44 character lines did not change. The three take overrides of the first render fell away with the old narration clips. Two new ones took their place: noli-fishing b5 (take 2) and noli-the-town ex7 (take 7, after the cut-off check refused takes 1 to 6 although Whisper heard the whole sentence in each).
- Machine checks on the 26: none refused by the cut-off rule; -17.3 to -16.1 LUFS; highest true peak -2.8 dBTP; Whisper at 0.90 or better on all 26 (it hears "cruise" for "krus" in the long line of lesson 6).
- The numbers further down (97 clips, both narrator voices) describe the first render, before this change.

Run for real, on the VPS:

- The API image built from the branch, against a fresh local database: 70 clips in `/app/content/audio`; `bootstrap --audio --dry-run` then `bootstrap --audio` set 70 URLs and copy nothing; a plain `bootstrap` and a plain `seed` afterwards keep all 70; `smoke --audio` passes all eight checks.
- Chromium and WebKit with the iPhone profile, against that image and a production build of the player branch: one Audio element, a second tap replaces the first, the same line restarts, three fast taps end on the last, leaving the story stops the clip. Chromium asks with `Range: bytes=0-` and gets 206 with the ETag.

Skipped, and why:

- Safari on a real iPhone: no such device here. It is the owner's step 6.
- Anything against production: the owner's.
- The two tests that run the real ffmpeg skip in CI, which has none. Adding it is a workflow change, and the push token has no workflow scope.
- `load_voxcpm` has no unit test (it needs the 7.5 GB model). It is proven by the render itself.
- The S3 store against a real bucket: the bucket refuses the API's credentials.

## Phase 4: Review

The design was reviewed before the build (see the Phase 0 record). After the build, two independent reviewers read the API branch: one as the operator running the runbook, one checking the work against this plan. Neither found a blocker. What they found, all fixed with tests on the API branch unless marked:

- A local store that is not the committed clip folder (a leftover `AUDIO_LOCAL_DIR`) would take a copy of the clips into the running container, and they would vanish at the next deploy. `bootstrap --audio` now refuses that when the database is not local, and the image no longer makes `/app/data/audio`.
- A plain `rizalai seed` dropped a reworded line's audio without a word. It now prints the audio tally and refuses to lose audio.
- A renamed or removed line lost its audio with "0 dropped". It now counts as dropped, so the refusal fires. A whole lesson removed from the content is not covered: it shows only in the deletion list (open).
- A wrong `AUDIO_BASE_URL` passed validation. Production now requires https and a path ending in `/audio`.
- Clips were copied to the store before the bootstrap's checks. They are now copied after every check and before the seed.
- The local store made its folder when constructed, so a dry run could create one. It is now made on the first write.
- `--content-dir` and the default store could point at different folders. The default store now follows the content directory.
- No test ran `bootstrap` through the command line, which is outside coverage. Eight tests now do, for `seed` and `bootstrap`.
- The smoke's range check did not look at the content type. It does now.
- Docs: the rollback text claimed a refusal that cannot act when the store is the clip folder itself; the runbook did not say `bootstrap --audio` must run inside the container; one new rollback case (after rolling the image back, run that image's `bootstrap --audio`). That case is written from the code and has not been exercised.

After the fixes: 711 API tests pass at 93.3 percent coverage (709 and 2 skipped without ffmpeg); ruff and mypy clean; web 364 tests on the player branch and 344 on the note branch, lint and type check clean, Playwright 28 passed on each.

Security and performance: the route reads only keys that match sixteen hex digits and an extension; no shell is involved in calling ffmpeg; nothing new runs on the request path except a file read in a worker thread. Feature flag: none. The audio appears when the owner runs `bootstrap --audio` and disappears with `bootstrap --clear-audio`, which is the switch.

Knowledge share: docs/deploy.md (the runbook), docs/rollback.md (six audio cases), apps/api/README.md (how to render), and the pull request descriptions, which explain the frontend parts for a reader who knows Python better.

## Phase 5: Retrospective

What went well:

- Measuring before deciding. Rendering all 70 lines on the first day found the clipped takes, the loudness spread and the spikes before any product code existed, and the listening page went out while the build ran.
- Rendering both narrator voices up front, so the owner's casting choice costs a file edit, not another hour of rendering.
- Running the real image and real browsers locally. It proved the runbook, the byte ranges and the player together before anything was pushed.
- The second review. It found the leftover-setting trap, which would have passed every check and failed at the next deploy.

What went badly:

- The cut-off rule was written into a brief from two examples and had to be replaced twice. A rule tuned on examples needs the adversarial cases (noise after the stop, a stop between frames) before it is specified.
- The plan changed under the builders. One builder followed the brief where the plan had moved on, which was right by its rules and cost a separate fix and a cherry-pick.
- The build session restarted mid-task and one builder was cut off with uncommitted work. Small commits limited the damage: one commit had to be finished by hand.
- The listening page was made from 16-bit files and the product encodes float samples, so "the files you heard" and "the files that ship" differ in bytes. The page should have been built from the product engine's output from the start.

Next time:

- Build any listening page from the product's own output.
- Give a heuristic its hostile test cases before writing its constants into a brief.
- Freeze the plan when builders start; collect changes in one list and apply them as a fix round.

Open after this plan:

- The owner's verdict on the 70 clips (the 26 narration lines in the narrator's new voice among them), the casting choices and the Tagalog note.
- Where production serves clips from (D44 is proposed).
- ffmpeg in CI, so the two real-encoder tests run there.
- A lesson removed from the content does not count as audio loss.
- The listed tech debt: no playing or failure indicator on the play button, the iPhone and Chrome caching notes, S3 timeouts.
