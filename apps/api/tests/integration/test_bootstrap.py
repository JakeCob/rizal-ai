"""Behaviors for `rizalai bootstrap` (plan 007, D37), against rizalai_test
with the small Gutenberg fixtures and the fixture content:
- Given a migrated empty database, when bootstrap runs, then it ingests the
  three editions, seeds, reports counts equal to the content's own totals,
  and succeeds; a second run skips every edition and changes no lesson.
- Given a missing corpus file or a digest mismatch in any edition, then it
  fails before writing anything.
- Given content whose refs cannot resolve against the corpus, then it fails
  before seeding writes anything.
- Given a database behind the code's migration head, then it fails before
  touching anything, and says to run alembic upgrade head.
- Given content that drops a lesson or exercise learners have rows for, then
  it refuses and leaves the rows in place, unless learner data loss is
  explicitly allowed; deletions with no learner rows are listed and done.
- Given a completed lesson whose exercise key is renamed in content, then it
  refuses, naming the exercise with the attempt and review row counts, and the
  rows survive; with learner data loss allowed it proceeds and they go.
- Given a unit removed from content, then its row goes too (same guard).
- Given --dry-run, then it prints the plan and writes nothing.
- Given an edition already present, when --embed is passed, then it still
  embeds the missing vectors.
- Given the database counts disagree with the content after seeding, then
  it fails.
- Given another run holding the advisory lock, then bootstrap waits for it.

Audio (plan 015, decision 6). A line is a vignette beat or a listen_tap, and
an audio plan is what `rizalai bootstrap --audio` builds first, from the
casting, the committed clips and the audio store:
- Given a plan with every clip, when bootstrap runs with it, then every line
  gets its URL and the summary says how many were set.
- Given a plan with a problem (a clip that is not committed), then bootstrap
  stops before it writes anything, and the database is exactly as it was.
- Given published audio, when a plain bootstrap runs on unchanged text, then
  every URL is kept and no lesson changes.
- Given published audio and a line whose text changed, when a plain
  bootstrap runs, then it refuses, names the line and writes nothing, on a
  dry run too; with audio loss allowed it goes through and the summary names
  the dropped line; with a plan that has the new clip the line gets it.
- Given published audio and a line whose id is renamed, when a plain
  bootstrap runs, then it refuses and names the old id: the URL it had
  would be gone, although no text changed.
- Given clear_audio, then no line has a URL and the summary names them all.
- Given a dry run with a plan, then it reports what it would set and copy,
  and writes nothing.
- Given a way to copy the clips, then bootstrap calls it once every check
  has passed and before the seed writes a URL; a run that is refused, at
  whatever check, never calls it, and neither does a dry run.
- Given a seed that does not do to the audio what was planned, then it is
  rolled back.
- The summary says which commit the image was built from when it is known.
"""

import asyncio
import hashlib
import shutil
import time
import uuid
from datetime import UTC, datetime
from pathlib import Path

import pytest
import yaml
from sqlalchemy import func, select, text

from rizalai.audio.casting import cast_lines, content_lines, load_casting
from rizalai.audio.engines import voice_engines
from rizalai.audio.publish import AudioPlan, copy_clips, plan_audio
from rizalai.audio.render import key_for, render_cast
from rizalai.audio.store import LocalAudioStore
from rizalai.content.loader import exercise_id, lesson_id, load_content, unit_id
from rizalai.content.seed import AudioTally, SeedReport
from rizalai.corpus.embeddings import FakeEmbedder
from rizalai.db.models import (
    Exercise,
    ExerciseAttempt,
    Lesson,
    ReviewQueue,
    SourcePassage,
    Unit,
    User,
    UserProgress,
)
from rizalai.ops import bootstrap as ops
from rizalai.ops.bootstrap import advisory_lock, bootstrap, database_revision, script_head

pytestmark = pytest.mark.anyio

API_ROOT = Path(__file__).resolve().parents[2]
FIXTURES = API_ROOT / "tests" / "fixtures"
CONTENT_DIR = FIXTURES / "content"
SOURCES = {key: FIXTURES / "gutenberg" / f"{key}.txt" for key in ("noli_es", "noli_tl", "noli_en")}
DIGESTS = {key: hashlib.sha256(path.read_bytes()).hexdigest() for key, path in SOURCES.items()}
HEAD = script_head(API_ROOT / "alembic.ini")
SCAFFOLD = lesson_id("scaffold-placeholder")


async def _run(db, content_dir: Path = CONTENT_DIR, **kwargs):
    kwargs.setdefault("sources", SOURCES)
    return await bootstrap(db, content_dir=content_dir, script_head=HEAD, **kwargs)


async def _count(db, model) -> int:
    return int(await db.scalar(select(func.count()).select_from(model)) or 0)


def _copy_content(tmp_path: Path) -> Path:
    work = tmp_path / "content"
    shutil.copytree(CONTENT_DIR, work)
    return work


def _drop_lesson(work: Path, filename: str) -> None:
    unit_file = work / "units" / "01-test-unit" / "unit.yaml"
    unit = yaml.safe_load(unit_file.read_text(encoding="utf-8"))
    unit["lessons"].remove(filename)
    unit_file.write_text(yaml.safe_dump(unit), encoding="utf-8")


async def _learner_on_scaffold(db) -> uuid.UUID:
    uid = uuid.uuid4()
    db.add(User(id=uid))
    await db.flush()
    db.add(UserProgress(user_id=uid, lesson_id=SCAFFOLD, lesson_version="v", completed_at=None))
    db.add(
        ExerciseAttempt(
            user_id=uid,
            exercise_id=exercise_id("scaffold-placeholder", "ex1"),
            lesson_id=SCAFFOLD,
            correct=True,
            response={"tokens": ["x"]},
            duration_ms=1,
        )
    )
    await db.commit()
    return uid


async def test_bootstrap_ingests_seeds_and_is_idempotent(db):
    first = await _run(db, digests=DIGESTS)
    assert first.ok, first.problems
    assert [e.skipped for e in first.editions] == [False, False, False]
    assert (first.counts.units, first.counts.lessons, first.counts.exercises) == (1, 4, 6)
    assert first.lessons_changed == 4
    passages = await _count(db, SourcePassage)
    assert passages == sum(e.parsed for e in first.editions)

    second = await _run(db, digests=DIGESTS)
    assert second.ok, second.problems
    assert [e.skipped for e in second.editions] == [True, True, True]
    assert second.lessons_changed == 0
    assert await _count(db, SourcePassage) == passages
    assert "skip" in second.summary()


async def test_a_missing_corpus_file_fails_before_any_write(db, tmp_path):
    sources = {**SOURCES, "noli_en": tmp_path / "missing.txt"}
    result = await _run(db, sources=sources)
    assert not result.ok and "missing corpus file" in result.problems[0]
    assert await _count(db, SourcePassage) == 0


async def test_a_digest_mismatch_fails_before_any_write(db):
    result = await _run(db, digests={**DIGESTS, "noli_tl": "0" * 64})
    assert not result.ok and "sha256" in result.problems[0]
    assert await _count(db, SourcePassage) == 0  # noli_es was not ingested either


async def test_unresolved_refs_fail_before_seeding(db, tmp_path):
    work = _copy_content(tmp_path)
    lesson_file = work / "units" / "01-test-unit" / "01-scaffold-placeholder.yaml"
    lesson = yaml.safe_load(lesson_file.read_text(encoding="utf-8"))
    lesson["source_passages"][0]["paragraph_index"] = 999
    lesson_file.write_text(yaml.safe_dump(lesson, allow_unicode=True), encoding="utf-8")

    result = await _run(db, content_dir=work)
    assert not result.ok
    assert any("unresolved" in p for p in result.problems)
    assert await _count(db, Lesson) == 0
    assert await _count(db, SourcePassage) == 0


async def test_a_database_behind_the_head_fails_before_any_work(db):
    result = await bootstrap(db, content_dir=CONTENT_DIR, sources=SOURCES, script_head="not-a-revision")
    assert not result.ok
    assert "alembic upgrade head" in result.problems[0]
    assert await _count(db, SourcePassage) == 0
    assert await database_revision(db) == HEAD


async def test_dropping_a_lesson_with_learner_rows_is_refused(db, tmp_path):
    await _run(db)
    await _learner_on_scaffold(db)
    work = _copy_content(tmp_path)
    _drop_lesson(work, "01-scaffold-placeholder.yaml")

    refused = await _run(db, content_dir=work)
    assert not refused.ok
    message = " ".join(refused.problems)
    assert "scaffold-placeholder" in message and "allow-learner-data-loss" in message
    assert refused.deletions.learner_rows == {"user_progress": 1, "exercise_attempts": 1, "review_queue": 0}
    assert await db.get(Lesson, SCAFFOLD) is not None
    assert await _count(db, UserProgress) == 1

    allowed = await _run(db, content_dir=work, allow_learner_data_loss=True)
    assert allowed.ok, allowed.problems
    assert await db.get(Lesson, SCAFFOLD) is None
    assert await _count(db, UserProgress) == 0


async def test_deletions_without_learner_rows_are_listed_and_done(db, tmp_path):
    await _run(db)
    work = _copy_content(tmp_path)
    _drop_lesson(work, "02-placeholder.yaml")
    result = await _run(db, content_dir=work)
    assert result.ok, result.problems
    assert result.deletions.lessons == ["noli-ch02-placeholder"]
    assert "delete lesson noli-ch02-placeholder" in result.summary()
    assert await db.get(Lesson, lesson_id("noli-ch02-placeholder")) is None


async def test_a_removed_unit_is_deleted(db, tmp_path):
    work = _copy_content(tmp_path)
    extra = work / "units" / "02-extra"
    extra.mkdir()
    (extra / "unit.yaml").write_text(
        'slug: extra-unit\ntitle: "Extra"\norder_index: 2\nlessons:\n  - 01-stub.yaml\n', encoding="utf-8"
    )
    (extra / "01-stub.yaml").write_text(
        'slug: extra-stub\ntitle: "Stub"\npublished: false\n', encoding="utf-8"
    )
    assert (await _run(db, content_dir=work)).ok
    assert await db.get(Unit, unit_id("extra-unit")) is not None

    shutil.rmtree(extra)
    result = await _run(db, content_dir=work)
    assert result.ok, result.problems
    assert result.deletions.units == ["extra-unit"]
    assert await db.get(Unit, unit_id("extra-unit")) is None
    assert result.counts.units == 1


async def test_dry_run_prints_the_plan_and_writes_nothing(db, tmp_path):
    empty = await _run(db, dry_run=True)
    assert empty.ok and empty.dry_run
    assert [e.skipped for e in empty.editions] == [False, False, False]
    assert "would ingest" in empty.summary()
    assert await _count(db, SourcePassage) == 0 and await _count(db, Lesson) == 0

    await _run(db)
    await _learner_on_scaffold(db)
    work = _copy_content(tmp_path)
    _drop_lesson(work, "01-scaffold-placeholder.yaml")
    plan = await _run(db, content_dir=work, dry_run=True)
    assert plan.deletions.lessons == ["scaffold-placeholder"]
    assert "dry run" in plan.summary()
    assert await db.get(Lesson, SCAFFOLD) is not None


async def test_embed_runs_on_an_edition_already_present(db):
    await _run(db)
    result = await _run(db, embedder=FakeEmbedder())
    assert result.ok, result.problems
    assert [e.skipped for e in result.editions] == [True, True, True]
    assert all(e.embedded == e.parsed for e in result.editions)
    missing = await db.scalar(
        select(func.count()).select_from(SourcePassage).where(SourcePassage.embedding.is_(None))
    )
    assert missing == 0


async def test_a_count_mismatch_fails(db, monkeypatch):
    async def seed_nothing(session, content_dir, audio=None, **kwargs):
        return SeedReport(audio=AudioTally(total=5))  # the audio is as planned: five silent lines

    monkeypatch.setattr(ops, "seed_content", seed_nothing)
    result = await _run(db)
    assert not result.ok
    assert any("differ from the content" in p for p in result.problems)


async def test_bootstrap_waits_on_the_advisory_lock(db, engine):
    async with engine.connect() as holder, engine.connect() as waiter:
        async with advisory_lock(holder):
            started = time.monotonic()
            task = asyncio.create_task(_run(db, lock_conn=waiter))
            await asyncio.sleep(0.5)
            assert not task.done()
        result = await task
        assert result.ok, result.problems
        assert time.monotonic() - started >= 0.5
        assert await holder.scalar(text("select pg_try_advisory_lock(7007)")) is True
        await holder.execute(text("select pg_advisory_unlock(7007)"))


async def test_renaming_a_completed_exercise_key_is_refused(db, tmp_path):
    await _run(db)
    ex1 = exercise_id("scaffold-placeholder", "ex1")
    uid = uuid.uuid4()
    db.add(User(id=uid))
    await db.flush()
    db.add(
        ExerciseAttempt(
            user_id=uid, exercise_id=ex1, lesson_id=SCAFFOLD, correct=True, response={}, duration_ms=1
        )
    )
    db.add(UserProgress(user_id=uid, lesson_id=SCAFFOLD, lesson_version="v", completed_at=datetime.now(UTC)))
    db.add(
        ReviewQueue(
            user_id=uid,
            exercise_id=ex1,
            due_at=datetime.now(UTC),
            stability=1.0,
            difficulty=5.0,
            state="review",
        )
    )
    await db.commit()

    work = _copy_content(tmp_path)
    lesson_file = work / "units" / "01-test-unit" / "01-scaffold-placeholder.yaml"
    data = yaml.safe_load(lesson_file.read_text(encoding="utf-8"))
    data["exercises"][0]["key"] = "ex1-renamed"
    for beat in data["vignette"]:
        if beat.get("exercise_after") == "ex1":
            beat["exercise_after"] = "ex1-renamed"
    lesson_file.write_text(yaml.safe_dump(data, allow_unicode=True), encoding="utf-8")

    refused = await _run(db, content_dir=work)
    assert not refused.ok
    message = " ".join(refused.problems)
    assert "scaffold-placeholder:ex1" in message
    assert "exercise_attempts 1" in message and "review_queue 1" in message
    assert refused.deletions.exercises == ["scaffold-placeholder:ex1"]
    assert await _count(db, ExerciseAttempt) == 1 and await _count(db, ReviewQueue) == 1
    assert await db.get(Exercise, ex1) is not None

    allowed = await _run(db, content_dir=work, allow_learner_data_loss=True)
    assert allowed.ok, allowed.problems
    assert await _count(db, ExerciseAttempt) == 0 and await _count(db, ReviewQueue) == 0
    assert await _count(db, UserProgress) == 1  # the lesson stays, so its progress stays
    assert await db.get(Exercise, ex1) is None


# Audio (plan 015)

SLUG = "scaffold-placeholder"
# The lines of the fixture lesson: four beats and the listen_tap, which is cut from b4.
REFS = ["b1", "b2", "b3", "b4", "ex3"]
AUDIO_BASE = "https://api.test/audio"
ALL_SET = AudioTally(total=5, with_url=5, newly_set=5, kept=0, dropped=[])
ALL_KEPT = AudioTally(total=5, with_url=5, newly_set=0, kept=5, dropped=[])


def _audio_plan(
    folder: Path, content_dir: Path = CONTENT_DIR, *, without: tuple[str, ...] = ()
) -> tuple[AudioPlan, Path, LocalAudioStore]:
    """What `rizalai bootstrap --audio` builds before it calls bootstrap: the
    plan, the clips folder it read and the store it asked. The fake voices of
    the fixture audio.yaml render the clips that stand in for the committed
    ones, here without the clips of the lines named in `without`."""
    casting = load_casting(content_dir)
    engines = voice_engines(casting, content_dir)
    cast = cast_lines(content_lines(load_content(content_dir)), casting)
    clips = folder / "clips"
    assert render_cast(cast, engines, clips).failed == []
    for line in cast:
        if line.line.ref in without:
            (clips / key_for(engines[line.voice], line.line.text, line.take)).unlink(missing_ok=True)
    store = LocalAudioStore(folder / "store", AUDIO_BASE)
    # The test database is local, and so a store beside the clips folder is allowed.
    return plan_audio(cast, engines, clips, store, database_is_local=True), clips, store


def _reword_b1(tmp_path: Path) -> Path:
    """A copy of the fixture content in which the first line says something else."""
    work = _copy_content(tmp_path)
    lesson_file = work / "units" / "01-test-unit" / "01-scaffold-placeholder.yaml"
    data = yaml.safe_load(lesson_file.read_text(encoding="utf-8"))
    data["vignette"][0]["tl"] = "Nagkaroon ng hapunan sa bahay ni Kapitan Tiago."
    lesson_file.write_text(yaml.safe_dump(data, allow_unicode=True), encoding="utf-8")
    return work


async def _audio_urls(db) -> dict[str, str | None]:
    """The URL of each line of the fixture lesson, read from the database itself."""
    vignette = await db.scalar(select(Lesson.vignette).where(Lesson.id == SCAFFOLD))
    found = {beat["line_id"]: beat["audio_url"] for beat in vignette}
    payload = await db.scalar(select(Exercise.payload).where(Exercise.id == exercise_id(SLUG, "ex3")))
    found["ex3"] = payload["audio_url"]
    return found


async def _snapshot(db) -> dict[str, object]:
    """Everything a bootstrap writes, read fresh, to show that a refusal wrote nothing."""
    units = await db.execute(select(Unit.id, Unit.slug, Unit.order_index).order_by(Unit.id))
    lessons = await db.execute(
        select(Lesson.id, Lesson.unit_id, Lesson.order_index, Lesson.version, Lesson.vignette).order_by(
            Lesson.id
        )
    )
    exercises = await db.execute(
        select(Exercise.id, Exercise.order_index, Exercise.payload, Exercise.answer).order_by(Exercise.id)
    )
    return {
        "units": [tuple(row) for row in units],
        "lessons": [tuple(row) for row in lessons],
        "exercises": [tuple(row) for row in exercises],
        "passages": await _count(db, SourcePassage),
    }


async def test_bootstrap_with_an_audio_plan_gives_every_line_its_url(db, tmp_path):
    plan, _, _ = _audio_plan(tmp_path)
    assert plan.problems == []

    result = await _run(db, audio=plan)

    assert result.ok, result.problems
    urls = await _audio_urls(db)
    assert urls == {ref: plan.urls[(SLUG, ref)] for ref in REFS}
    assert all(url is not None and url.startswith(f"{AUDIO_BASE}/") for url in urls.values())
    assert urls["ex3"] == urls["b4"]  # the listen_tap plays the clip of the beat it is cut from
    assert result.audio == ALL_SET
    assert "audio: 5 of 5 lines have a clip (5 set, 0 kept, 0 dropped)" in result.summary().splitlines()


async def test_a_plain_bootstrap_keeps_every_published_url(db, tmp_path):
    plan, _, _ = _audio_plan(tmp_path)
    await _run(db, audio=plan)
    published = await _snapshot(db)

    plain = await _run(db)

    assert plain.ok, plain.problems
    assert plain.lessons_changed == 0
    assert await _snapshot(db) == published
    assert await _audio_urls(db) == {ref: plan.urls[(SLUG, ref)] for ref in REFS}
    assert plain.audio == ALL_KEPT
    assert "audio: 5 of 5 lines have a clip (0 set, 5 kept, 0 dropped)" in plain.summary().splitlines()


async def test_a_second_bootstrap_with_audio_keeps_every_url_and_copies_nothing(db, tmp_path):
    plan, clips, store = _audio_plan(tmp_path)
    assert copy_clips(plan, clips, store) == 4
    await _run(db, audio=plan)

    again, _, _ = _audio_plan(tmp_path)
    result = await _run(db, audio=again)
    result.clips = copy_clips(again, clips, store)

    assert (again.problems, again.copy) == ([], [])
    assert result.ok, result.problems
    assert result.lessons_changed == 0
    assert result.audio == ALL_KEPT
    # Nothing to copy is still said: it is what a store that serves the clips folder always answers.
    assert "clips: 0 copied to the audio store" in result.summary().splitlines()


async def test_a_plan_with_a_missing_clip_stops_before_anything_is_written(db, tmp_path):
    plan, _, _ = _audio_plan(tmp_path, without=("b2",))

    refused = await _run(db, audio=plan, digests=DIGESTS)

    assert not refused.ok
    assert refused.problems == plan.problems
    assert refused.problems[0].startswith("scaffold-placeholder/b2: clip ")
    # Not even the corpus went in: the plan is checked before the first write.
    assert await _count(db, SourcePassage) == 0
    assert await _count(db, Unit) == 0 and await _count(db, Lesson) == 0
    assert refused.audio == AudioTally()
    assert refused.summary().splitlines()[-1] == "bootstrap FAILED"


async def test_a_plan_with_a_missing_clip_leaves_published_audio_as_it_was(db, tmp_path):
    first, _, _ = _audio_plan(tmp_path / "first")
    await _run(db, audio=first)
    published = await _snapshot(db)
    work = _reword_b1(tmp_path)
    plan, _, _ = _audio_plan(tmp_path / "second", work, without=("b1",))  # the new line was not rendered

    refused = await _run(db, content_dir=work, audio=plan)

    assert not refused.ok
    assert len(refused.problems) == 1 and refused.problems[0].startswith("scaffold-placeholder/b1: clip ")
    assert await _snapshot(db) == published


async def test_a_plain_bootstrap_refuses_to_silence_a_line_whose_text_changed(db, tmp_path):
    plan, _, _ = _audio_plan(tmp_path)
    await _run(db, audio=plan)
    published = await _snapshot(db)
    work = _reword_b1(tmp_path)

    refused = await _run(db, content_dir=work)

    assert not refused.ok
    assert len(refused.problems) == 1
    problem = refused.problems[0]
    assert problem.startswith("1 line ") and "scaffold-placeholder/b1" in problem
    assert "--audio" in problem and "--allow-audio-loss" in problem
    assert await _snapshot(db) == published
    assert refused.audio == AudioTally(total=5, with_url=4, kept=4, dropped=["scaffold-placeholder/b1"])
    lines = refused.summary().splitlines()
    assert "audio: 4 of 5 lines would have a clip (0 set, 4 kept, 1 dropped)" in lines
    assert "would be dropped: scaffold-placeholder/b1" in lines
    assert lines[-1] == "bootstrap FAILED"


async def test_a_plain_bootstrap_refuses_to_silence_a_line_whose_id_was_renamed(db, tmp_path):
    plan, _, _ = _audio_plan(tmp_path)
    await _run(db, audio=plan)
    published = await _snapshot(db)
    work = _renamed_b1(tmp_path)

    refused = await _run(db, content_dir=work)

    assert not refused.ok
    assert len(refused.problems) == 1
    assert refused.problems[0].startswith("1 line ") and "scaffold-placeholder/b1:" not in refused.problems[0]
    assert "scaffold-placeholder/b1;" in refused.problems[0]
    assert await _snapshot(db) == published
    assert refused.audio == AudioTally(total=5, with_url=4, kept=4, dropped=["scaffold-placeholder/b1"])
    assert "would be dropped: scaffold-placeholder/b1" in refused.summary().splitlines()

    allowed = await _run(db, content_dir=work, allow_audio_loss=True)

    assert allowed.ok, allowed.problems
    assert "dropped: scaffold-placeholder/b1" in allowed.summary().splitlines()


async def test_a_dry_run_refuses_a_lost_line_the_same_way(db, tmp_path):
    plan, _, _ = _audio_plan(tmp_path)
    await _run(db, audio=plan)
    work = _reword_b1(tmp_path)

    refused = await _run(db, content_dir=work, dry_run=True)

    assert not refused.ok
    assert "scaffold-placeholder/b1" in refused.problems[0] and "--allow-audio-loss" in refused.problems[0]


async def test_allowing_audio_loss_lets_the_changed_line_go_silent_and_names_it(db, tmp_path):
    plan, _, _ = _audio_plan(tmp_path)
    await _run(db, audio=plan)
    work = _reword_b1(tmp_path)

    allowed = await _run(db, content_dir=work, allow_audio_loss=True)

    assert allowed.ok, allowed.problems
    kept = {ref: plan.urls[(SLUG, ref)] for ref in REFS if ref != "b1"}
    assert await _audio_urls(db) == {"b1": None, **kept}
    assert allowed.audio == AudioTally(total=5, with_url=4, kept=4, dropped=["scaffold-placeholder/b1"])
    lines = allowed.summary().splitlines()
    assert "audio: 4 of 5 lines have a clip (0 set, 4 kept, 1 dropped)" in lines
    assert "dropped: scaffold-placeholder/b1" in lines
    assert lines[-1] == "bootstrap ok"


async def test_a_plan_made_after_the_change_gives_the_line_its_new_clip(db, tmp_path):
    """The standing command after a content change: render, listen, commit, bootstrap --audio."""
    first, _, _ = _audio_plan(tmp_path / "first")
    await _run(db, audio=first)
    work = _reword_b1(tmp_path)
    second, _, _ = _audio_plan(tmp_path / "second", work)

    result = await _run(db, content_dir=work, audio=second)

    assert result.ok, result.problems
    assert result.audio == AudioTally(total=5, with_url=5, newly_set=1, kept=4, dropped=[])
    urls = await _audio_urls(db)
    assert urls["b1"] == second.urls[(SLUG, "b1")] != first.urls[(SLUG, "b1")]
    assert {ref: urls[ref] for ref in REFS[1:]} == {ref: first.urls[(SLUG, ref)] for ref in REFS[1:]}
    assert "audio: 5 of 5 lines have a clip (1 set, 4 kept, 0 dropped)" in result.summary().splitlines()


async def test_clear_audio_silences_every_line(db, tmp_path):
    plan, _, _ = _audio_plan(tmp_path)
    await _run(db, audio=plan)

    cleared = await _run(db, clear_audio=True)

    assert cleared.ok, cleared.problems
    assert await _audio_urls(db) == dict.fromkeys(REFS)
    assert cleared.audio == AudioTally(total=5, dropped=[f"scaffold-placeholder/{ref}" for ref in REFS])
    lines = cleared.summary().splitlines()
    assert "audio: 0 of 5 lines have a clip (0 set, 0 kept, 5 dropped)" in lines
    dropped = [line for line in lines if line.startswith("dropped: ")]
    assert dropped == [f"dropped: scaffold-placeholder/{ref}" for ref in REFS]
    # And the way back is the plan again.
    assert (await _run(db, audio=plan)).audio == ALL_SET


async def test_a_dry_run_with_audio_says_what_it_would_do_and_writes_nothing(db, tmp_path):
    await _run(db)
    before = await _snapshot(db)
    plan, _, store = _audio_plan(tmp_path)

    result = await _run(db, audio=plan, dry_run=True)

    assert result.ok, result.problems
    assert await _snapshot(db) == before
    assert await _audio_urls(db) == dict.fromkeys(REFS)
    assert not (tmp_path / "store").exists()  # a dry run does not even make the folder
    assert store.get(plan.copy[0]) is None
    assert result.audio == ALL_SET
    lines = result.summary().splitlines()
    assert "dry run: nothing written" in lines
    assert "audio: 5 of 5 lines would have a clip (5 set, 0 kept, 0 dropped)" in lines
    assert "clips: 4 would be copied to the audio store" in lines


async def test_a_dry_run_on_an_empty_database_with_audio_writes_nothing(db, tmp_path):
    plan, _, _ = _audio_plan(tmp_path)

    result = await _run(db, audio=plan, dry_run=True)

    assert result.ok, result.problems
    assert await _count(db, SourcePassage) == 0 and await _count(db, Lesson) == 0
    assert result.audio == ALL_SET


async def test_a_dry_run_of_clear_audio_names_the_lines_it_would_silence(db, tmp_path):
    plan, _, _ = _audio_plan(tmp_path)
    await _run(db, audio=plan)
    published = await _snapshot(db)

    result = await _run(db, clear_audio=True, dry_run=True)

    assert result.ok, result.problems
    assert await _snapshot(db) == published
    lines = result.summary().splitlines()
    assert "audio: 0 of 5 lines would have a clip (0 set, 0 kept, 5 dropped)" in lines
    assert [line for line in lines if "dropped: " in line] == [
        f"would be dropped: scaffold-placeholder/{ref}" for ref in REFS
    ]


async def test_the_summary_says_how_many_clips_were_copied_and_from_which_commit(db, tmp_path):
    plan, clips, store = _audio_plan(tmp_path)

    plain = (await _run(db, audio=plan)).summary().splitlines()
    result = await _run(db, audio=plan, publish_clips=lambda: copy_clips(plan, clips, store))
    result.commit = "0eac31c5d2f1"

    assert not any(line.startswith(("clips:", "image commit:")) for line in plain)
    assert result.clips == 4
    lines = result.summary().splitlines()
    assert "clips: 4 copied to the audio store" in lines
    assert "image commit: 0eac31c5d2f1" in lines


async def test_the_clips_are_copied_after_the_checks_and_before_the_seed(db, tmp_path, monkeypatch):
    plan, clips, store = _audio_plan(tmp_path)
    real_seed = ops.seed_content
    held_at_seed: list[bool] = []

    async def watching_seed(session, content_dir, audio=None, **kwargs):
        held_at_seed.extend(store.exists(key) for key in plan.copy)
        return await real_seed(session, content_dir, audio, **kwargs)

    monkeypatch.setattr(ops, "seed_content", watching_seed)

    result = await _run(db, audio=plan, publish_clips=lambda: copy_clips(plan, clips, store))

    assert result.ok, result.problems
    # A URL is never written for a clip the store does not hold yet.
    assert held_at_seed == [True] * 4


def _renamed_b1(tmp_path: Path) -> Path:
    work = _copy_content(tmp_path)
    lesson_file = work / "units" / "01-test-unit" / "01-scaffold-placeholder.yaml"
    data = yaml.safe_load(lesson_file.read_text(encoding="utf-8"))
    data["vignette"][0]["line_id"] = "b1a"
    lesson_file.write_text(yaml.safe_dump(data, allow_unicode=True), encoding="utf-8")
    return work


@pytest.mark.parametrize("refusal", ["missing corpus file", "digest", "audio loss"])
async def test_a_refused_bootstrap_copies_no_clip(db, tmp_path, refusal):
    plan, clips, store = _audio_plan(tmp_path)
    calls: list[int] = []

    def publish() -> int:
        calls.append(1)
        return copy_clips(plan, clips, store)

    kwargs: dict[str, object] = {"audio": plan}
    if refusal == "missing corpus file":
        kwargs["sources"] = {**SOURCES, "noli_tl": tmp_path / "absent.txt"}
    elif refusal == "digest":
        kwargs["digests"] = {**DIGESTS, "noli_en": "0" * 64}
    else:
        # Published under the old ids, then one is renamed: its URL would be lost.
        await _run(db, audio=plan)
        work = _renamed_b1(tmp_path)
        plan, clips, store = _audio_plan(tmp_path / "second", work)
        kwargs = {"audio": plan, "content_dir": work}

    refused = await _run(db, publish_clips=publish, **kwargs)

    assert not refused.ok
    assert calls == [] and refused.clips is None
    assert not any(line.startswith("clips:") for line in refused.summary().splitlines())
    # The store was never written to: it has not even made its folder.
    assert not store.directory.exists()


async def test_a_dry_run_copies_no_clip_and_says_how_many_it_would(db, tmp_path):
    plan, clips, store = _audio_plan(tmp_path)
    calls: list[int] = []

    result = await _run(db, audio=plan, dry_run=True, publish_clips=lambda: calls.append(1) or 0)

    assert result.ok, result.problems
    assert calls == [] and result.clips == 4
    assert "clips: 4 would be copied to the audio store" in result.summary().splitlines()
    assert not store.directory.exists()


async def test_a_seed_that_does_not_do_what_was_planned_is_rolled_back(db, tmp_path, monkeypatch):
    await _run(db)
    before = await _snapshot(db)
    plan, _, _ = _audio_plan(tmp_path)
    real_seed = ops.seed_content

    async def seed_without_b3(session, content_dir, audio=None, **kwargs):
        def source(lesson: str, ref: str, text: str) -> str | None:
            return None if ref == "b3" else audio(lesson, ref, text)

        return await real_seed(session, content_dir, source, **kwargs)

    monkeypatch.setattr(ops, "seed_content", seed_without_b3)

    result = await _run(db, audio=plan)

    assert not result.ok
    assert len(result.problems) == 1 and "rolled back" in result.problems[0]
    assert "planned" in result.problems[0] and "5 set" in result.problems[0] and "4 set" in result.problems[0]
    assert await _snapshot(db) == before
    assert await _audio_urls(db) == dict.fromkeys(REFS)


def test_the_audio_loss_problem_counts_the_lines_and_names_the_first_five():
    one = ops.audio_loss_problem(["aralin/b1"])
    five = ops.audio_loss_problem([f"aralin/b{n}" for n in range(1, 6)])
    seven = ops.audio_loss_problem([f"aralin/b{n}" for n in range(1, 8)])

    assert one.startswith("1 line ") and "aralin/b1" in one and "more" not in one
    assert five.startswith("5 lines ") and "aralin/b5" in five and "more" not in five
    assert seven.startswith("7 lines ")
    assert "aralin/b1, aralin/b2, aralin/b3, aralin/b4, aralin/b5 and 2 more" in seven
    assert "aralin/b6" not in seven and "aralin/b7" not in seven
    for problem in (one, five, seven):
        assert "--audio" in problem and "--allow-audio-loss" in problem
