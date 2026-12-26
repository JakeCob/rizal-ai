"""Seed units, lessons, and exercises from content YAML. Idempotent.

Lessons dropped from a unit.yaml and exercises whose key vanished are
deleted, and with prune_units so are units no longer in content; learner
rows referencing them cascade. `rizalai bootstrap` guards that.

Audio (plan 015). A line is a vignette beat or a listen_tap. A URL written
in the YAML wins. Otherwise the seed asks its audio source, a function from
lesson slug, line id and text to a URL, and when that has none it keeps the
URL the line already has in the database, as long as its text is unchanged.
So a plain seed keeps published audio, a changed line goes silent (its old
clip speaks the old text), and a URL taken out of the YAML stays until
clear_audio, which silences every line the YAML gives no URL. A line whose
id is renamed is a new line: the URL stays behind with the old id and is
lost. Each seed counts what it did in an AudioTally, and audio_changes gives
the same count without writing, which is how `rizalai bootstrap` refuses to
lose audio. `rizalai seed` refuses too, through seed_keeping_audio.

Exercises are stored as payload (what the learner sees) and answer (the key)
in separate columns. The API merges them for the client today (DECISIONS.md
D15); the split keeps server-only grading possible later.
"""

import logging
import uuid
from collections.abc import Callable
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from sqlalchemy import delete, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from rizalai.content.loader import (
    NAMESPACE,
    UnitContent,
    content_hash,
    exercise_id,
    lesson_id,
    load_content,
    unit_id,
)
from rizalai.contracts.lesson import LessonContent, ListenTap, PassageRef
from rizalai.db.models import Exercise, Lesson, SourcePassage, Unit

log = logging.getLogger(__name__)

ANSWER_FIELDS = frozenset({"answer_tokens", "accepted_orders", "correct_index"})


# Lesson slug, line id (a beat's line_id or a listen_tap's key) and the line's
# text in; the URL of its clip out, or None when the source has none.
AudioSource = Callable[[str, str, str], str | None]

# What the database holds for the lines of one kind in one lesson: line id to (text, URL).
LinesBefore = dict[str, tuple[str, str | None]]


@dataclass
class AudioTally:
    """What a seed does to the audio of the lines: every vignette beat and
    every listen_tap of the content."""

    total: int = 0
    with_url: int = 0
    newly_set: int = 0  # the URL is new, or is not the one the line had
    kept: int = 0  # the URL is the one the line had
    dropped: list[str] = field(default_factory=list)  # <slug>/<line id>: had a URL, has none now

    def count(self, line: str, before: str | None, after: str | None) -> None:
        self.total += 1
        if after is None:
            if before is not None:
                self.dropped.append(line)
            return
        self.with_url += 1
        if after == before:
            self.kept += 1
        else:
            self.newly_set += 1

    def gone(self, line: str, before: str | None) -> None:
        """A line the database has and the lesson no longer does (a renamed
        or removed id). It is not a line of the content, so it is not in the
        total, but a URL it had is lost with it."""
        if before is not None:
            self.dropped.append(line)

    def lines(self, written: bool) -> list[str]:
        """The audio lines of a command's summary: the counts, then each
        dropped line. `written` says whether the seed was committed."""
        have, dropped = ("have", "dropped") if written else ("would have", "would be dropped")
        counts = (
            f"audio: {self.with_url} of {self.total} lines {have} a clip "
            f"({self.newly_set} set, {self.kept} kept, {len(self.dropped)} dropped)"
        )
        return [counts, *(f"{dropped}: {line}" for line in self.dropped)]


def audio_loss_problem(dropped: list[str]) -> str:
    """Why a seed is refused: these lines (<lesson slug>/<line id>) have
    audio and would lose it. A changed text does that, because the clip a
    line has speaks its old words, and so does an id the lesson no longer
    has, because the URL is kept by id."""
    count = "1 line" if len(dropped) == 1 else f"{len(dropped)} lines"
    named = ", ".join(dropped[:5]) + (f" and {len(dropped) - 5} more" if len(dropped) > 5 else "")
    return (
        f"{count} would lose audio, because the text changed or the line id is gone: {named}; render, "
        "listen to and commit the new clips and run `rizalai bootstrap --audio`, or run "
        "`rizalai bootstrap --allow-audio-loss` to let them go silent"
    )


class AudioLossError(RuntimeError):
    """A seed would silence lines that have audio, and was not written."""

    def __init__(self, tally: AudioTally) -> None:
        super().__init__(audio_loss_problem(tally.dropped))
        self.tally = tally


@dataclass
class SeedReport:
    units: int = 0
    lessons: int = 0
    exercises: int = 0
    unresolved_passages: int = 0
    audio: AudioTally = field(default_factory=AudioTally)


def split_exercise(exercise_dump: dict[str, Any]) -> tuple[dict[str, Any], dict[str, Any]]:
    payload = {k: v for k, v in exercise_dump.items() if k not in ANSWER_FIELDS}
    answer = {k: v for k, v in exercise_dump.items() if k in ANSWER_FIELDS}
    return payload, answer


async def resolve_passage_ids(session: AsyncSession, refs: list[PassageRef]) -> tuple[list[uuid.UUID], int]:
    ids: list[uuid.UUID] = []
    unresolved = 0
    for ref in refs:
        stmt = select(SourcePassage.id).where(
            SourcePassage.work == ref.work,
            SourcePassage.language == ref.language,
            SourcePassage.chapter == ref.chapter,
            SourcePassage.paragraph_index == ref.paragraph_index,
        )
        found = await session.scalar(stmt)
        if found is None:
            unresolved += 1
            log.warning("source passage not ingested yet: %s", ref.model_dump())
        else:
            ids.append(found)
    return ids, unresolved


def _locator_clause(ref: PassageRef) -> list[Any]:
    return [
        SourcePassage.work == ref.work,
        SourcePassage.language == ref.language,
        SourcePassage.chapter == ref.chapter,
        SourcePassage.paragraph_index == ref.paragraph_index,
    ]


async def align_passage_groups(session: AsyncSession, lesson_slug: str, refs: list[PassageRef]) -> int:
    """Stamp passage_group_id on refs that share a group. The id derives from
    the lesson slug and group name, so re-seeding is stable. Returns the
    number of rows updated. Alignment is by content, recorded by the author,
    never inferred from chapter numbers."""
    updated = 0
    for ref in refs:
        if ref.group is None:
            continue
        group_id = uuid.uuid5(NAMESPACE, f"group:{lesson_slug}:{ref.group}")
        result: Any = await session.execute(
            update(SourcePassage).where(*_locator_clause(ref)).values(passage_group_id=group_id)
        )
        updated += int(result.rowcount or 0)
    return updated


def _url(value: object) -> str | None:
    return value if isinstance(value, str) and value else None


def line_audio_url(
    lesson: str,
    line_id: str,
    text: str,
    *,
    written: str | None,
    before: tuple[str, str | None] | None,
    audio: AudioSource | None,
    clear_audio: bool,
) -> str | None:
    """The URL one line gets from a seed. The seed and audio_changes both
    decide here, so what is planned is what is written. In order: a URL
    written in the YAML wins; clear_audio silences the line; then the URL the
    source has for it; then the URL the line already has in the database
    (`before` is its text and URL there), if its text is unchanged. A changed
    line goes silent, because the old clip speaks the old text."""
    if written:
        return written
    if clear_audio:
        return None
    sourced = audio(lesson, line_id, text) if audio is not None else None
    if sourced:
        return sourced
    return before[1] if before is not None and before[0] == text else None


async def _lines_before(session: AsyncSession, lid: uuid.UUID) -> tuple[LinesBefore, LinesBefore]:
    """The text and URL of each beat and of each listen_tap the lesson has in
    the database. Columns are selected, not objects: the seed writes through
    Core, so a lesson this session loaded earlier would still show the URLs
    it had before the last seed."""
    vignette = await session.scalar(select(Lesson.vignette).where(Lesson.id == lid))
    beats = {str(b["line_id"]): (str(b["tl"]), _url(b.get("audio_url"))) for b in vignette or []}
    payloads = await session.scalars(
        select(Exercise.payload).where(Exercise.lesson_id == lid, Exercise.type == "listen_tap")
    )
    listens = {str(p.get("key")): (str(p.get("transcript_tl")), _url(p.get("audio_url"))) for p in payloads}
    return beats, listens


def _lesson_audio(
    lesson: LessonContent,
    before: tuple[LinesBefore, LinesBefore],
    audio: AudioSource | None,
    clear_audio: bool,
    tally: AudioTally,
) -> tuple[dict[str, str | None], dict[str, str | None]]:
    """The URL of every beat (by line_id) and of every listen_tap (by key) of
    one lesson, each counted in `tally`. A line the database has under an id
    the lesson no longer has is counted as dropped when it had a URL."""
    beats_before, listens_before = before

    def decide(
        line_id: str, text: str, written: str | None, found: tuple[str, str | None] | None
    ) -> str | None:
        url = line_audio_url(
            lesson.slug, line_id, text, written=written, before=found, audio=audio, clear_audio=clear_audio
        )
        tally.count(f"{lesson.slug}/{line_id}", found[1] if found else None, url)
        return url

    beats = {
        b.line_id: decide(b.line_id, b.tl, b.audio_url, beats_before.get(b.line_id)) for b in lesson.vignette
    }
    for line_id, (_, had) in beats_before.items():
        if line_id not in beats:
            tally.gone(f"{lesson.slug}/{line_id}", had)
    listens = {
        e.key: decide(e.key, e.transcript_tl, e.audio_url, listens_before.get(e.key))
        for e in lesson.exercises
        if isinstance(e, ListenTap)
    }
    for key, (_, had) in listens_before.items():
        if key not in listens:
            tally.gone(f"{lesson.slug}/{key}", had)
    return beats, listens


async def audio_changes(
    session: AsyncSession,
    units: list[UnitContent],
    audio: AudioSource | None = None,
    *,
    clear_audio: bool = False,
) -> AudioTally:
    """What seeding this content would do to the audio, without writing."""
    tally = AudioTally()
    for unit in units:
        for lesson in unit.lessons:
            before = await _lines_before(session, lesson_id(lesson.slug))
            _lesson_audio(lesson, before, audio, clear_audio, tally)
    return tally


async def _seed_lesson(
    session: AsyncSession,
    unit_uuid: uuid.UUID,
    order_index: int,
    lesson: LessonContent,
    report: SeedReport,
    audio: AudioSource | None = None,
    clear_audio: bool = False,
) -> None:
    lid = lesson_id(lesson.slug)
    beat_urls, listen_urls = _lesson_audio(
        lesson, await _lines_before(session, lid), audio, clear_audio, report.audio
    )
    passage_ids, unresolved = await resolve_passage_ids(session, lesson.source_passages)
    report.unresolved_passages += unresolved
    await align_passage_groups(session, lesson.slug, lesson.source_passages)

    values = {
        "id": lid,
        "unit_id": unit_uuid,
        "slug": lesson.slug,
        "title": lesson.title,
        "title_tl": lesson.title_tl,
        "order_index": order_index,
        "version": content_hash(lesson),
        "published": lesson.published,
        "estimated_minutes": lesson.estimated_minutes,
        "vignette": [
            {**b.model_dump(mode="json"), "audio_url": beat_urls[b.line_id]} for b in lesson.vignette
        ],
        "grammar_focus": lesson.grammar_focus,
        "target_vocab": [v.model_dump(mode="json") for v in lesson.target_vocab],
        "source_passage_ids": passage_ids,
    }
    stmt = insert(Lesson).values(**values)
    stmt = stmt.on_conflict_do_update(
        index_elements=["id"], set_={k: v for k, v in values.items() if k != "id"}
    )
    await session.execute(stmt)
    report.lessons += 1

    current_ids = [exercise_id(lesson.slug, e.key) for e in lesson.exercises]
    await session.execute(delete(Exercise).where(Exercise.lesson_id == lid, Exercise.id.not_in(current_ids)))
    # Park existing order indexes so reordering cannot collide on the unique constraint.
    await session.execute(
        update(Exercise).where(Exercise.lesson_id == lid).values(order_index=-Exercise.order_index - 1)
    )
    for order, exercise in enumerate(lesson.exercises):
        payload, answer = split_exercise(exercise.model_dump(mode="json"))
        if isinstance(exercise, ListenTap):
            payload["audio_url"] = listen_urls[exercise.key]
        ex_values = {
            "id": exercise_id(lesson.slug, exercise.key),
            "lesson_id": lid,
            "order_index": order,
            "type": exercise.type,
            "payload": payload,
            "answer": answer,
            "xp": exercise.xp,
        }
        ex_stmt = insert(Exercise).values(**ex_values)
        ex_stmt = ex_stmt.on_conflict_do_update(
            index_elements=["id"], set_={k: v for k, v in ex_values.items() if k != "id"}
        )
        await session.execute(ex_stmt)
        report.exercises += 1


async def seed_content(
    session: AsyncSession,
    content_dir: Path,
    audio: AudioSource | None = None,
    *,
    clear_audio: bool = False,
    prune_units: bool = False,
    commit: bool = True,
) -> SeedReport:
    report = SeedReport()
    units = load_content(content_dir)
    if prune_units:
        await session.execute(delete(Unit).where(Unit.id.not_in([unit_id(u.slug) for u in units])))
    for unit in units:
        uid = unit_id(unit.slug)
        values = {
            "id": uid,
            "slug": unit.slug,
            "title": unit.title,
            "title_tl": unit.title_tl,
            "order_index": unit.order_index,
        }
        stmt = insert(Unit).values(**values)
        stmt = stmt.on_conflict_do_update(
            index_elements=["id"], set_={k: v for k, v in values.items() if k != "id"}
        )
        await session.execute(stmt)
        report.units += 1
        # Lessons dropped from unit.yaml leave the spine. Park the order of
        # the survivors so reordering cannot collide on (unit_id, order_index).
        keep = [lesson_id(lesson.slug) for lesson in unit.lessons]
        await session.execute(delete(Lesson).where(Lesson.unit_id == uid, Lesson.id.not_in(keep)))
        await session.execute(
            update(Lesson).where(Lesson.unit_id == uid).values(order_index=-Lesson.order_index - 1)
        )
        for order, lesson in enumerate(unit.lessons):
            await _seed_lesson(session, uid, order, lesson, report, audio, clear_audio)
    if commit:
        await session.commit()
    return report


async def seed_keeping_audio(session: AsyncSession, content_dir: Path) -> SeedReport:
    """What `rizalai seed` runs: a plain seed that refuses to lose audio. It
    seeds without committing; when a line that had a URL would have none, it
    rolls back and raises AudioLossError, which names the lines. Letting
    them go silent is `rizalai bootstrap --allow-audio-loss`."""
    report = await seed_content(session, content_dir, commit=False)
    if report.audio.dropped:
        await session.rollback()
        raise AudioLossError(report.audio)
    await session.commit()
    return report
