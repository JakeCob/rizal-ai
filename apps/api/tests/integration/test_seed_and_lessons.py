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

Audio URLs (plan 015). A line is a vignette beat or a listen_tap:
- Given an audio source, when the seed runs, then it is asked for every line
  by lesson slug, line id and text, and each line it answers for gets that URL.
- Given a line that has a URL, when a seed gives it none and its text is
  unchanged, then the URL is kept, whether or not there is a source; when
  its text has changed, then the URL is dropped and the line is named.
- Given clear_audio, then every line is silent, whatever the source says.
- Given a URL written in the YAML, then it wins over everything else.
- Every seed counts what it did to the lines: how many there are, how many
  have a URL, how many URLs are new, how many were kept, and which lines
  lost theirs. audio_changes gives the same count without writing.
- Given a line that has a URL and whose id the lesson no longer has (a
  renamed line_id or exercise key), then it counts as dropped and is named.
- Given seed_keeping_audio, which is what `rizalai seed` runs: when a line
  would lose its audio, then it refuses, names the line and writes nothing;
  otherwise it seeds and commits as seed_content does.
"""

import shutil
import uuid
from pathlib import Path

import pytest
import yaml
from sqlalchemy import func, select

from rizalai.content.loader import content_hash, lesson_id, load_content
from rizalai.content.seed import AudioLossError, AudioTally, audio_changes, seed_content, seed_keeping_audio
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


# Audio URLs

SLUG = "scaffold-placeholder"
# The fixture lesson's lines in the order a seed meets them: four beats, then the listen_tap.
LINES = [
    ("b1", "May hapunan sa bahay ni Kapitan Tiago."),
    ("b2", "Marami ang bisita ngayong gabi."),
    ("b3", "Dumating ang isang binata."),
    ("b4", "Siya si Crisostomo Ibarra."),
    ("ex3", "Siya si Crisostomo Ibarra."),
]
REFS = [ref for ref, _ in LINES]


def url(ref: str, host: str = "cdn.test") -> str:
    return f"https://{host}/audio/{ref}.wav"


def every_line(lesson: str, ref: str, text: str) -> str | None:
    """An audio source that has a clip for every line."""
    return url(ref)


def no_line(lesson: str, ref: str, text: str) -> str | None:
    return None


async def _urls(db) -> dict[str, str | None]:
    """The URL of each line of the fixture lesson, read from the database itself."""
    lid = lesson_id(SLUG)
    vignette = await db.scalar(select(Lesson.vignette).where(Lesson.id == lid))
    found = {beat["line_id"]: beat["audio_url"] for beat in vignette}
    payloads = await db.scalars(
        select(Exercise.payload).where(Exercise.lesson_id == lid, Exercise.type == "listen_tap")
    )
    for payload in payloads:
        found[payload["key"]] = payload["audio_url"]
    return found


def _edit_lesson(tmp_path: Path, edit) -> Path:
    """A copy of the fixture content whose first lesson went through `edit`."""
    work = tmp_path / "content"
    if not work.exists():
        shutil.copytree(CONTENT_DIR, work)
    lesson_file = work / "units" / "01-test-unit" / "01-scaffold-placeholder.yaml"
    data = yaml.safe_load(lesson_file.read_text(encoding="utf-8"))
    edit(data)
    lesson_file.write_text(yaml.safe_dump(data, allow_unicode=True), encoding="utf-8")
    return work


async def test_the_seed_asks_the_source_for_every_line_and_sets_what_it_answers(db):
    asked: list[tuple[str, str, str]] = []

    def source(lesson: str, ref: str, text: str) -> str | None:
        asked.append((lesson, ref, text))
        return url(ref) if ref in ("b1", "ex3") else None

    report = await seed_content(db, CONTENT_DIR, audio=source)

    assert asked == [(SLUG, ref, text) for ref, text in LINES]
    assert await _urls(db) == {"b1": url("b1"), "b2": None, "b3": None, "b4": None, "ex3": url("ex3")}
    assert report.audio == AudioTally(total=5, with_url=2, newly_set=2, kept=0, dropped=[])


async def test_a_seed_with_no_source_leaves_new_lines_silent(db):
    report = await seed_content(db, CONTENT_DIR)

    assert await _urls(db) == dict.fromkeys(REFS)
    assert report.audio == AudioTally(total=5, with_url=0, newly_set=0, kept=0, dropped=[])


async def test_a_plain_seed_keeps_the_url_of_every_unchanged_line(db):
    await seed_content(db, CONTENT_DIR, audio=every_line)

    report = await seed_content(db, CONTENT_DIR)

    assert await _urls(db) == {ref: url(ref) for ref in REFS}
    assert report.audio == AudioTally(total=5, with_url=5, newly_set=0, kept=5, dropped=[])


async def test_a_source_that_has_no_url_for_a_line_keeps_the_one_it_has(db):
    await seed_content(db, CONTENT_DIR, audio=every_line)

    def only_a_retake_of_b2(lesson: str, ref: str, text: str) -> str | None:
        return url("b2", host="retake.test") if ref == "b2" else None

    report = await seed_content(db, CONTENT_DIR, audio=only_a_retake_of_b2)

    assert await _urls(db) == {**{ref: url(ref) for ref in REFS}, "b2": url("b2", host="retake.test")}
    # A URL that differs from the one the line had counts as set, not as kept.
    assert report.audio == AudioTally(total=5, with_url=5, newly_set=1, kept=4, dropped=[])


async def test_a_source_that_gives_the_url_a_line_already_has_counts_it_as_kept(db):
    await seed_content(db, CONTENT_DIR, audio=every_line)

    report = await seed_content(db, CONTENT_DIR, audio=every_line)

    assert report.audio == AudioTally(total=5, with_url=5, newly_set=0, kept=5, dropped=[])


async def test_a_line_whose_text_changed_loses_its_url_and_is_named(db, tmp_path):
    await seed_content(db, CONTENT_DIR, audio=every_line)

    def reword(data: dict) -> None:
        data["vignette"][0]["tl"] = "Nagkaroon ng hapunan sa bahay ni Kapitan Tiago."
        data["exercises"][2]["transcript_tl"] = "Siya si Ibarra."
        data["exercises"][2]["answer_tokens"] = ["Siya", "si", "Ibarra"]

    report = await seed_content(db, _edit_lesson(tmp_path, reword))

    # The old clips speak the old lines.
    assert await _urls(db) == {"b1": None, "b2": url("b2"), "b3": url("b3"), "b4": url("b4"), "ex3": None}
    assert report.audio == AudioTally(
        total=5, with_url=3, newly_set=0, kept=3, dropped=[f"{SLUG}/b1", f"{SLUG}/ex3"]
    )


async def test_a_changed_line_takes_the_url_the_source_has_for_its_new_text(db, tmp_path):
    await seed_content(db, CONTENT_DIR, audio=every_line)

    def reword(data: dict) -> None:
        data["vignette"][0]["tl"] = "Nagkaroon ng hapunan sa bahay ni Kapitan Tiago."

    def new_clip(lesson: str, ref: str, text: str) -> str | None:
        return url("b1-new") if text.startswith("Nagkaroon") else None

    report = await seed_content(db, _edit_lesson(tmp_path, reword), audio=new_clip)

    assert (await _urls(db))["b1"] == url("b1-new")
    assert report.audio == AudioTally(total=5, with_url=5, newly_set=1, kept=4, dropped=[])


async def test_clear_audio_silences_every_line_whatever_the_source_says(db):
    await seed_content(db, CONTENT_DIR, audio=every_line)

    report = await seed_content(db, CONTENT_DIR, audio=every_line, clear_audio=True)

    assert await _urls(db) == dict.fromkeys(REFS)
    assert report.audio == AudioTally(
        total=5, with_url=0, newly_set=0, kept=0, dropped=[f"{SLUG}/{ref}" for ref in REFS]
    )

    again = await seed_content(db, CONTENT_DIR, clear_audio=True)
    assert again.audio == AudioTally(total=5, with_url=0, newly_set=0, kept=0, dropped=[])


async def test_a_url_written_in_the_yaml_wins_over_the_source_and_over_clear_audio(db, tmp_path):
    def write_urls(data: dict) -> None:
        data["vignette"][0]["audio_url"] = "https://hand.test/b1.mp3"
        data["exercises"][2]["audio_url"] = "https://hand.test/ex3.mp3"

    work = _edit_lesson(tmp_path, write_urls)
    by_hand = {"b1": "https://hand.test/b1.mp3", "ex3": "https://hand.test/ex3.mp3"}

    report = await seed_content(db, work, audio=every_line)
    assert await _urls(db) == {**{ref: url(ref) for ref in REFS}, **by_hand}
    assert report.audio == AudioTally(total=5, with_url=5, newly_set=5, kept=0, dropped=[])

    cleared = await seed_content(db, work, audio=every_line, clear_audio=True)
    assert await _urls(db) == {**dict.fromkeys(REFS), **by_hand}
    assert cleared.audio == AudioTally(
        total=5, with_url=2, newly_set=0, kept=2, dropped=[f"{SLUG}/b2", f"{SLUG}/b3", f"{SLUG}/b4"]
    )


async def test_a_blank_url_in_the_yaml_counts_as_none(db, tmp_path):
    def blank(data: dict) -> None:
        data["vignette"][0]["audio_url"] = ""
        data["exercises"][2]["audio_url"] = ""

    await seed_content(db, _edit_lesson(tmp_path, blank), audio=every_line)

    assert await _urls(db) == {ref: url(ref) for ref in REFS}


async def test_a_blank_url_in_the_database_is_no_url(db):
    await seed_content(db, CONTENT_DIR)
    lesson = await db.get(Lesson, lesson_id(SLUG))
    lesson.vignette = [{**beat, "audio_url": ""} for beat in lesson.vignette]
    await db.commit()

    report = await seed_content(db, CONTENT_DIR)

    assert await _urls(db) == dict.fromkeys(REFS)
    assert report.audio == AudioTally(total=5, with_url=0, newly_set=0, kept=0, dropped=[])


async def test_a_line_keeps_only_the_url_of_its_own_lesson(db, tmp_path):
    """Line ids and exercise keys repeat from lesson to lesson (b1, ex3)."""
    work = tmp_path / "content"
    shutil.copytree(CONTENT_DIR, work)
    folder = work / "units" / "01-test-unit"
    twin = yaml.safe_load((folder / "01-scaffold-placeholder.yaml").read_text(encoding="utf-8"))
    twin["slug"] = "twin"
    (folder / "05-twin.yaml").write_text(yaml.safe_dump(twin, allow_unicode=True), encoding="utf-8")
    unit = yaml.safe_load((folder / "unit.yaml").read_text(encoding="utf-8"))
    unit["lessons"].append("05-twin.yaml")
    (folder / "unit.yaml").write_text(yaml.safe_dump(unit), encoding="utf-8")

    def only_the_first_lesson(lesson: str, ref: str, text: str) -> str | None:
        return url(ref) if lesson == SLUG else None

    await seed_content(db, work, audio=only_the_first_lesson)
    report = await seed_content(db, work)

    assert await _urls(db) == {ref: url(ref) for ref in REFS}
    twin_id = lesson_id("twin")
    vignette = await db.scalar(select(Lesson.vignette).where(Lesson.id == twin_id))
    listen = await db.scalar(
        select(Exercise.payload).where(Exercise.lesson_id == twin_id, Exercise.type == "listen_tap")
    )
    assert [beat["audio_url"] for beat in vignette] == [None] * 4 and listen["audio_url"] is None
    assert report.audio == AudioTally(total=10, with_url=5, newly_set=0, kept=5, dropped=[])


async def test_the_seed_reads_the_urls_the_database_holds_not_what_the_session_remembers(db):
    """The seed writes through Core, so a lesson the session loaded earlier
    still shows the URLs it had then. A later seed must not put them back."""
    await seed_content(db, CONTENT_DIR, audio=every_line)
    lesson = await db.get(Lesson, lesson_id(SLUG))
    listen = await db.scalar(
        select(Exercise).where(Exercise.lesson_id == lesson.id, Exercise.type == "listen_tap")
    )
    assert lesson.vignette[0]["audio_url"] == url("b1") and listen.payload["audio_url"] == url("ex3")

    await seed_content(db, CONTENT_DIR, clear_audio=True)
    report = await seed_content(db, CONTENT_DIR)

    assert await _urls(db) == dict.fromkeys(REFS)
    assert report.audio == AudioTally(total=5, with_url=0, newly_set=0, kept=0, dropped=[])


async def test_audio_changes_counts_what_a_seed_would_do_and_writes_nothing(db, tmp_path):
    units = load_content(CONTENT_DIR)
    assert await audio_changes(db, units) == AudioTally(total=5)
    assert await audio_changes(db, units, every_line) == AudioTally(total=5, with_url=5, newly_set=5)
    assert await _counts(db) == (0, 0, 0)

    await seed_content(db, CONTENT_DIR, audio=every_line)
    before = await _urls(db)

    def reword(data: dict) -> None:
        data["vignette"][0]["tl"] = "Nagkaroon ng hapunan sa bahay ni Kapitan Tiago."

    work = _edit_lesson(tmp_path, reword)
    plain = await audio_changes(db, load_content(work))
    cleared = await audio_changes(db, units, every_line, clear_audio=True)
    retaken = await audio_changes(db, units, lambda lesson, ref, text: url(ref, host="retake.test"))

    assert plain == AudioTally(total=5, with_url=4, newly_set=0, kept=4, dropped=[f"{SLUG}/b1"])
    assert cleared == AudioTally(total=5, dropped=[f"{SLUG}/{ref}" for ref in REFS])
    assert retaken == AudioTally(total=5, with_url=5, newly_set=5)
    # Nothing was written by asking.
    assert await _urls(db) == before
    row = await db.scalar(select(Lesson.version).where(Lesson.id == lesson_id(SLUG)))
    assert row == content_hash(units[0].lessons[0])

    # And each count is the one the seed itself reports.
    assert (await seed_content(db, work)).audio == plain


@pytest.mark.parametrize("clear_audio", [False, True], ids=["plain", "clear"])
async def test_audio_changes_and_the_seed_agree_on_a_lesson_with_urls_in_the_yaml(db, tmp_path, clear_audio):
    def write_url(data: dict) -> None:
        data["vignette"][1]["audio_url"] = "https://hand.test/b2.mp3"

    await seed_content(db, CONTENT_DIR, audio=every_line)
    work = _edit_lesson(tmp_path, write_url)

    planned = await audio_changes(db, load_content(work), no_line, clear_audio=clear_audio)
    seeded = await seed_content(db, work, audio=no_line, clear_audio=clear_audio)

    assert planned == seeded.audio
    assert planned.newly_set == 1 and (await _urls(db))["b2"] == "https://hand.test/b2.mp3"


def _rename_b1_and_ex3(data: dict) -> None:
    data["vignette"][0]["line_id"] = "b1a"
    data["exercises"][2]["key"] = "ex3a"


async def test_a_line_whose_id_is_gone_from_the_lesson_counts_as_dropped_and_is_named(db, tmp_path):
    await seed_content(db, CONTENT_DIR, audio=every_line)
    work = _edit_lesson(tmp_path, _rename_b1_and_ex3)

    planned = await audio_changes(db, load_content(work))
    report = await seed_content(db, work)

    # The renamed lines are new lines without a clip, and the old ids took their URLs with them.
    found = await _urls(db)
    assert found == {"b1a": None, "b2": url("b2"), "b3": url("b3"), "b4": url("b4"), "ex3a": None}
    assert report.audio == AudioTally(
        total=5, with_url=3, newly_set=0, kept=3, dropped=[f"{SLUG}/b1", f"{SLUG}/ex3"]
    )
    assert planned == report.audio


async def test_a_gone_line_that_had_no_url_is_not_counted(db, tmp_path):
    await seed_content(db, CONTENT_DIR)

    report = await seed_content(db, _edit_lesson(tmp_path, _rename_b1_and_ex3))

    assert report.audio == AudioTally(total=5, with_url=0, newly_set=0, kept=0, dropped=[])


async def test_the_guarded_seed_keeps_published_audio_and_commits(db):
    await seed_content(db, CONTENT_DIR, audio=every_line)

    report = await seed_keeping_audio(db, CONTENT_DIR)

    assert (report.units, report.lessons, report.exercises) == (1, 4, 6)
    assert report.audio == AudioTally(total=5, with_url=5, newly_set=0, kept=5, dropped=[])
    assert await _urls(db) == {ref: url(ref) for ref in REFS}


async def test_the_guarded_seed_refuses_to_silence_a_reworded_line_and_writes_nothing(db, tmp_path):
    await seed_content(db, CONTENT_DIR, audio=every_line)

    def reword(data: dict) -> None:
        data["vignette"][0]["tl"] = "Nagkaroon ng hapunan sa bahay ni Kapitan Tiago."
        data["title"] = "Another title"

    with pytest.raises(AudioLossError) as caught:
        await seed_keeping_audio(db, _edit_lesson(tmp_path, reword))

    message = str(caught.value)
    assert message.startswith("1 line ") and f"{SLUG}/b1" in message
    assert "rizalai bootstrap --audio" in message and "rizalai bootstrap --allow-audio-loss" in message
    assert caught.value.tally == AudioTally(total=5, with_url=4, newly_set=0, kept=4, dropped=[f"{SLUG}/b1"])
    # Rolled back: the old text, its clip and the old title are all still there.
    assert await _urls(db) == {ref: url(ref) for ref in REFS}
    lesson = (await db.execute(select(Lesson.title, Lesson.vignette).where(Lesson.slug == SLUG))).one()
    assert lesson.title != "Another title"
    assert lesson.vignette[0]["tl"] == "May hapunan sa bahay ni Kapitan Tiago."


async def test_the_guarded_seed_refuses_a_renamed_line_too(db, tmp_path):
    await seed_content(db, CONTENT_DIR, audio=every_line)

    with pytest.raises(AudioLossError, match=f"2 lines .*{SLUG}/b1, {SLUG}/ex3"):
        await seed_keeping_audio(db, _edit_lesson(tmp_path, _rename_b1_and_ex3))

    assert await _urls(db) == {ref: url(ref) for ref in REFS}


def test_the_audio_lines_of_a_summary_say_whether_it_was_written():
    tally = AudioTally(total=5, with_url=4, newly_set=1, kept=3, dropped=[f"{SLUG}/b1"])

    assert tally.lines(written=True) == [
        "audio: 4 of 5 lines have a clip (1 set, 3 kept, 1 dropped)",
        f"dropped: {SLUG}/b1",
    ]
    assert tally.lines(written=False) == [
        "audio: 4 of 5 lines would have a clip (1 set, 3 kept, 1 dropped)",
        f"would be dropped: {SLUG}/b1",
    ]
