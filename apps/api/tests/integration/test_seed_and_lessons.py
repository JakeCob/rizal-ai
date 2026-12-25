"""Behaviors:
- Given the content directory, when the seed runs twice, then units, lessons,
  and exercises exist once and lesson.version equals the content hash.
- Given a seeded lesson, when GET /lessons/{id} is called with a valid JWT,
  then 200 with a body that validates against LessonOut.
- Given no JWT, then 401. Given an unknown id, then 404.
- Given a valid JWT, when GET /tree is called, then the first published lesson
  is active and unpublished lessons are locked.
- Given exercises in the database, then payload rows do not contain the
  answer fields, and the API merges them back.
"""

import uuid
from pathlib import Path

import pytest
from sqlalchemy import func, select

from rizalai.content.loader import content_hash, lesson_id, load_content
from rizalai.content.seed import seed_content
from rizalai.contracts.lesson import LessonOut
from rizalai.contracts.tree import Tree
from rizalai.db.models import Exercise, Lesson, SourcePassage, Unit
from tests.helpers import mint_token

pytestmark = pytest.mark.anyio

CONTENT_DIR = Path(__file__).resolve().parents[1] / "fixtures" / "content"
REAL_CONTENT_DIR = Path(__file__).resolve().parents[3].parent / "content"


async def _counts(db) -> tuple[int, int, int]:
    units = await db.scalar(select(func.count()).select_from(Unit))
    lessons = await db.scalar(select(func.count()).select_from(Lesson))
    exercises = await db.scalar(select(func.count()).select_from(Exercise))
    return units, lessons, exercises


async def test_seed_is_idempotent_and_versions_by_hash(db):
    report = await seed_content(db, CONTENT_DIR)
    assert (report.units, report.lessons, report.exercises) == (1, 4, 6)
    first = await _counts(db)
    await seed_content(db, CONTENT_DIR)
    assert await _counts(db) == first == (1, 4, 6)

    units = load_content(CONTENT_DIR)
    placeholder = units[0].lessons[0]
    row = await db.get(Lesson, lesson_id(placeholder.slug))
    assert row is not None
    assert row.version == content_hash(placeholder)


async def test_exercise_payload_excludes_answer(db):
    await seed_content(db, CONTENT_DIR)
    rows = (await db.scalars(select(Exercise).order_by(Exercise.order_index))).all()
    assert len(rows) == 6
    for row in rows:
        assert "answer_tokens" not in row.payload
        assert "correct_index" not in row.payload
        assert row.answer  # never empty


async def test_accepted_orders_live_in_the_answer_column(db):
    await seed_content(db, CONTENT_DIR)
    rows = (await db.scalars(select(Exercise).order_by(Exercise.order_index))).all()
    by_key = {row.payload["key"]: row for row in rows}
    assert by_key["ex5"].answer["accepted_orders"] == [["isang", "binata", "ang", "Dumating"]]
    assert by_key["ex1"].answer["accepted_orders"] == []
    for row in rows:
        assert "accepted_orders" not in row.payload


async def test_get_lesson_requires_auth(client, db):
    await seed_content(db, CONTENT_DIR)
    response = await client.get(f"/lessons/{lesson_id('scaffold-placeholder')}")
    assert response.status_code == 401


async def test_get_lesson_returns_contract_shape(client, db):
    await seed_content(db, CONTENT_DIR)
    _, token = mint_token()
    response = await client.get(
        f"/lessons/{lesson_id('scaffold-placeholder')}", headers={"Authorization": f"Bearer {token}"}
    )
    assert response.status_code == 200, response.text
    lesson = LessonOut.model_validate(response.json())
    assert lesson.slug == "scaffold-placeholder"
    assert len(lesson.vignette) == 4
    assert len(lesson.exercises) == 6
    assert [e.order_index for e in lesson.exercises] == list(range(6))
    first = lesson.exercises[0].exercise
    assert first.type == "sentence_assembly"
    assert first.answer_tokens == ["Marami", "ang", "bisita", "ngayong", "gabi"]
    assert lesson.version == content_hash(load_content(CONTENT_DIR)[0].lessons[0])
    fifth = lesson.exercises[4].exercise
    assert fifth.type == "sentence_assembly"
    assert fifth.accepted_orders == [["isang", "binata", "ang", "Dumating"]]
    assert response.json()["exercises"][4]["exercise"]["accepted_orders"] == [
        ["isang", "binata", "ang", "Dumating"]
    ]


async def test_get_unknown_lesson_is_404(client, db):
    _, token = mint_token()
    response = await client.get(f"/lessons/{uuid.uuid4()}", headers={"Authorization": f"Bearer {token}"})
    assert response.status_code == 404


async def test_tree_marks_first_published_active_and_stubs_locked(client, db):
    await seed_content(db, CONTENT_DIR)
    _, token = mint_token()
    response = await client.get("/tree", headers={"Authorization": f"Bearer {token}"})
    assert response.status_code == 200, response.text
    tree = Tree.model_validate(response.json())
    assert len(tree.units) == 1
    statuses = [(lesson.slug, lesson.status) for lesson in tree.units[0].lessons]
    assert statuses == [
        ("scaffold-placeholder", "active"),
        ("noli-ch02-placeholder", "locked"),
        ("noli-ch03-placeholder", "locked"),
        ("noli-ch04-placeholder", "locked"),
    ]
    assert (
        tree.units[0].lessons[0].xp_reward == 50
    )  # five of six: the fixture listen_tap has no audio (plan 014 C)


async def test_tree_lists_the_noli_chapters_each_lesson_reads(client, db):
    """Plan 014 E: given a lesson pinned to passages from several chapters,
    when the tree is read, then it lists those chapters once each, in order;
    an unwritten stub lists none and says it is not published."""
    await seed_content(db, CONTENT_DIR)
    first = await db.get(Lesson, lesson_id("scaffold-placeholder"))
    assert first is not None
    passages = [
        SourcePassage(
            work="noli",
            language=language,
            chapter=chapter,
            paragraph_index=9000 + index,
            text="x",
            char_start=0,
            char_end=1,
            license_note="test",
        )
        for index, (language, chapter) in enumerate([("tl", 12), ("es", 2), ("es", 12), ("en", 2)])
    ]
    db.add_all(passages)
    await db.flush()
    first.source_passage_ids = [p.id for p in passages]
    await db.commit()

    _, token = mint_token()
    response = await client.get("/tree", headers={"Authorization": f"Bearer {token}"})
    lessons = Tree.model_validate(response.json()).units[0].lessons
    assert [(lesson.chapters, lesson.published) for lesson in lessons] == [
        ([2, 12], True),
        ([], False),
        ([], False),
        ([], False),
    ]


async def test_tree_carries_tagalog_titles_and_null_where_there_is_none(client, db, tmp_path):
    """Plan 014 F: given title_tl in unit.yaml and in a lesson file, when the
    tree is read, then both are sent; a title with no Tagalog is null, and
    taking one out of the YAML clears it on the next seed."""
    import shutil

    import yaml

    work = tmp_path / "content"
    shutil.copytree(CONTENT_DIR, work)
    folder = work / "units" / "01-test-unit"

    def set_title(name: str, title_tl: str | None) -> None:
        data = yaml.safe_load((folder / name).read_text())
        data.pop("title_tl", None)
        if title_tl:
            data["title_tl"] = title_tl
        (folder / name).write_text(yaml.safe_dump(data, allow_unicode=True))

    async def titles() -> tuple[str | None, list[str | None]]:
        await seed_content(db, work)
        _, token = mint_token()
        response = await client.get("/tree", headers={"Authorization": f"Bearer {token}"})
        unit = Tree.model_validate(response.json()).units[0]
        return unit.title_tl, [lesson.title_tl for lesson in unit.lessons]

    set_title("unit.yaml", "Ang pagsubok")
    set_title("01-scaffold-placeholder.yaml", "Ang hapunan")
    assert await titles() == ("Ang pagsubok", ["Ang hapunan", None, None, None])

    set_title("01-scaffold-placeholder.yaml", None)
    assert await titles() == ("Ang pagsubok", [None, None, None, None])


async def test_seed_removes_dropped_lessons_and_survives_reorder(db, tmp_path):
    """Behavior: given a lesson removed from unit.yaml and the remaining
    lessons reordered, when the seed runs again, then the dropped lesson is
    gone, no unique constraint on (unit_id, order_index) fires, and the
    remaining lessons carry their new order."""
    import shutil

    import yaml

    from rizalai.db.models import Unit

    work = tmp_path / "content"
    shutil.copytree(CONTENT_DIR, work)
    await seed_content(db, work)
    assert (await _counts(db))[1] == 4

    unit_file = work / "units" / "01-test-unit" / "unit.yaml"
    unit = yaml.safe_load(unit_file.read_text())
    unit["lessons"] = ["03-placeholder.yaml", "01-scaffold-placeholder.yaml", "04-placeholder.yaml"]
    unit_file.write_text(yaml.safe_dump(unit))

    report = await seed_content(db, work)
    assert report.lessons == 3
    assert (await _counts(db))[1] == 3
    assert await db.get(Lesson, lesson_id("noli-ch02-placeholder")) is None
    unit_row = await db.scalar(select(Unit).where(Unit.slug == "test-unit"))
    rows = (
        await db.scalars(select(Lesson).where(Lesson.unit_id == unit_row.id).order_by(Lesson.order_index))
    ).all()
    assert [(r.slug, r.order_index) for r in rows] == [
        ("noli-ch03-placeholder", 0),
        ("scaffold-placeholder", 1),
        ("noli-ch04-placeholder", 2),
    ]


async def test_seed_fills_audio_urls_from_store(db, tmp_path):
    """Behavior: given rendered audio in the store for some vignette lines and
    a listen_tap transcript, when the seed runs with that store, then those
    rows get audio_url and the rest stay null."""
    from rizalai.audio.engines import FakeTTS
    from rizalai.audio.render import render_lines
    from rizalai.audio.store import LocalAudioStore

    store = LocalAudioStore(tmp_path, base_url="https://cdn.test/audio")
    engine = FakeTTS()
    units = load_content(CONTENT_DIR)
    placeholder = units[0].lessons[0]
    first_beat = placeholder.vignette[0].tl
    listen = next(e for e in placeholder.exercises if e.type == "listen_tap")
    render_lines([first_beat, listen.transcript_tl], engine, store)

    await seed_content(db, CONTENT_DIR, audio=(store, engine))
    row = await db.get(Lesson, lesson_id(placeholder.slug))
    assert row is not None
    urls = [b["audio_url"] for b in row.vignette]
    assert urls[0] is not None and urls[0].startswith("https://cdn.test/audio/")
    assert urls[1] is None
    ex = await db.scalar(select(Exercise).where(Exercise.lesson_id == row.id, Exercise.type == "listen_tap"))
    assert ex is not None
    assert str(ex.payload["audio_url"]).startswith("https://cdn.test/audio/")
    assert ex.payload["audio_url"] != urls[0]  # a different line, a different file
