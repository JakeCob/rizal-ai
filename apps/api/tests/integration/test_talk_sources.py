"""Behaviors for the chat's sources and its search (plan 033):
- the committed notes on Rizal's life load, and become passages in both
  languages that are marked as the site's words, never Rizal's
- loading them again changes nothing; a note taken out of the file is taken
  out of the database
- embed_pending fills every passage that has no vector, of any work
- search returns the closest passages from three pools: Rizal's own text,
  the translation in the reader's language, and the notes in that language;
  footnotes and scraps of a few words are left out
- the counters add up per day in Manila, and the day turns at Manila's midnight
"""

from datetime import UTC, date, datetime
from pathlib import Path

import pytest
from sqlalchemy import func, select

from rizalai.corpus.gutenberg import EDITIONS
from rizalai.corpus.ingest import ingest_text
from rizalai.db.models import SourcePassage
from rizalai.talk import limits
from rizalai.talk.search import MAX_NOTES, MIN_NOVEL_CHARS, NOVEL_PER_POOL, search
from rizalai.talk.sources import LifeNote, embed_pending, is_rizals_own, load_life_notes, upsert_life_notes
from tests.helpers import KeywordEmbedder

pytestmark = pytest.mark.anyio

FIXTURES = Path(__file__).resolve().parents[1] / "fixtures" / "gutenberg"
REPO = Path(__file__).resolve().parents[4]
NOTES = [
    LifeNote(
        key="a",
        en="The eleven children, eldest first: Saturnina, Paciano.",
        tl="Ang magkakapatid, mula sa panganay: Saturnina, Paciano.",
    ),
    LifeNote(
        key="b",
        en="Born: June 19, 1861, in Calamba, Laguna.",
        tl="Ipinanganak: Hunyo 19, 1861, sa Calamba, Laguna.",
    ),
]


def test_the_committed_notes_load():
    notes = load_life_notes(REPO / "content" / "sources" / "life.json")
    assert len(notes) >= 25
    assert any("Saturnina, Paciano" in n.tl for n in notes)
    assert all(n.en and n.tl and "\u2014" not in n.en + n.tl for n in notes)


async def _life(db):
    return (
        await db.scalars(
            select(SourcePassage)
            .where(SourcePassage.work == "life")
            .order_by(SourcePassage.language, SourcePassage.paragraph_index)
        )
    ).all()


async def test_notes_become_passages_that_are_the_sites_words(db):
    assert await upsert_life_notes(db, NOTES) == 4
    rows = await _life(db)
    assert [(r.language, r.paragraph_index, r.chapter) for r in rows] == [
        ("en", 1, 0),
        ("en", 2, 0),
        ("tl", 1, 0),
        ("tl", 2, 0),
    ]
    assert all(r.translator == "rizalai" and not is_rizals_own(r) for r in rows)
    assert all("not Rizal's own words" in r.license_note for r in rows)
    assert rows[0].tags == {"kind": "note", "key": "a"}


async def test_loading_again_changes_nothing_and_a_removed_note_goes(db):
    await upsert_life_notes(db, NOTES)
    ids = [r.id for r in await _life(db)]
    await upsert_life_notes(db, NOTES)
    assert [r.id for r in await _life(db)] == ids
    await upsert_life_notes(db, NOTES[:1])
    assert len(await _life(db)) == 2


async def test_a_changed_note_loses_its_old_vector(db):
    embedder = KeywordEmbedder("Saturnina")
    await upsert_life_notes(db, NOTES)
    await embed_pending(db, embedder)
    changed = [
        LifeNote(key="a", en="Changed words here, long enough to be a note.", tl=NOTES[0].tl),
        NOTES[1],
    ]
    await upsert_life_notes(db, changed)
    pending = await db.scalar(
        select(func.count())
        .select_from(SourcePassage)
        .where(SourcePassage.work == "life", SourcePassage.embedding.is_(None))
    )
    assert pending == 1


async def test_embed_pending_fills_every_passage_without_a_vector(db):
    embedder = KeywordEmbedder("Santiago")
    await ingest_text(
        db, EDITIONS["noli_es"], (FIXTURES / "noli_es.txt").read_text(encoding="utf-8"), embedder=None
    )
    await upsert_life_notes(db, NOTES)
    total = await db.scalar(select(func.count()).select_from(SourcePassage))
    assert await embed_pending(db, embedder, batch_size=3) == total
    assert await embed_pending(db, embedder) == 0
    assert (
        await db.scalar(
            select(func.count()).select_from(SourcePassage).where(SourcePassage.embedding.is_(None))
        )
        == 0
    )


async def test_search_draws_from_rizals_text_the_readers_translation_and_the_notes(db):
    embedder = KeywordEmbedder("Santiago", "Saturnina")
    for key in ("noli_es", "noli_tl", "noli_en"):
        await ingest_text(
            db, EDITIONS[key], (FIXTURES / f"{key}.txt").read_text(encoding="utf-8"), embedder=None
        )
    await upsert_life_notes(db, NOTES)
    await embed_pending(db, embedder)

    vector = embedder.embed(["Santiago"])[0].dense
    found = await search(db, vector, "tl", novel_per_pool=3, notes=3, min_novel_chars=60)
    kinds = [(f.passage.work, f.passage.language) for f in found]
    assert kinds.count(("noli", "es")) == 3 and kinds.count(("noli", "tl")) == 3
    assert kinds.count(("life", "tl")) == 2 and ("noli", "en") not in kinds and ("life", "en") not in kinds
    assert [f.distance for f in found] == sorted(f.distance for f in found)
    best = [f for f in found if f.distance < 0.01]
    assert {(f.passage.language, f.passage.chapter, f.passage.paragraph_index) for f in best} == {
        ("es", 1, 1),
        ("tl", 1, 1),
    }
    assert all(
        f.passage.tags.get("kind") != "footnote" and len(f.passage.text) >= 60
        for f in found
        if f.passage.work == "noli"
    )

    # Sizes a caller may set, for a corpus as small as this one: one passage of each edition, one note.
    few = await search(db, vector, "tl", novel_per_pool=1, notes=1, min_novel_chars=60)
    assert [(f.passage.work, f.passage.language) for f in few].count(("noli", "es")) == 1 and len(few) == 3
    # Left to itself the search takes no line of the novel under 250 characters (plan 033, the first run:
    # a short line that names a character was nearer to "Who is he?" than the paragraph that describes him).
    assert MIN_NOVEL_CHARS == 250 and NOVEL_PER_POOL == 4 and MAX_NOTES == 30
    long_only = await search(db, vector, "tl")
    assert all(len(f.passage.text) >= 250 for f in long_only if f.passage.work == "noli")
    # Every note comes along (30 a language, a line or two each), so a fact of his life is never missed.
    assert [(f.passage.work, f.passage.language) for f in long_only].count(("life", "tl")) == 2

    # A chapter the question names is searched too, whatever else is nearer (plan 033, the second round).
    def chapters(results, language):
        return {
            f.passage.chapter for f in results if (f.passage.work, f.passage.language) == ("noli", language)
        }

    assert chapters(few, "es") == {1} and chapters(few, "tl") == {1}
    named = await search(db, vector, "tl", novel_per_pool=1, notes=1, min_novel_chars=60, chapter=2)
    assert chapters(named, "es") == {1, 2} and chapters(named, "tl") == {1, 2}
    assert len({f.passage.id for f in named}) == len(named) == 5
    assert [f.distance for f in named] == sorted(f.distance for f in named)
    # Naming the chapter the nearest passages are in adds nothing twice.
    same = await search(db, vector, "tl", novel_per_pool=1, notes=1, min_novel_chars=60, chapter=1)
    assert len({f.passage.id for f in same}) == len(same)

    english = await search(db, embedder.embed(["Saturnina"])[0].dense, "en")
    assert english[0].passage.work == "life" and english[0].passage.language == "en"
    assert ("noli", "tl") not in [(f.passage.work, f.passage.language) for f in english]


async def test_counters_add_up_and_are_read_back(db):
    day = date(2026, 12, 30)
    assert await limits.spent(db, day, "user", "u1") == 0
    assert await limits.add(db, day, "user", "u1") == 1
    assert await limits.add(db, day, "user", "u1") == 2
    assert await limits.add(db, day, "spend", "all", 2500) == 2500
    assert await limits.spent(db, day, "user", "u1") == 2
    assert await limits.spent(db, date(2026, 12, 31), "user", "u1") == 0


def test_the_day_and_the_month_turn_at_manilas_midnight():
    late = datetime(2026, 12, 31, 15, 59, tzinfo=UTC)  # 23:59 in Manila
    after = datetime(2026, 12, 31, 16, 0, tzinfo=UTC)  # midnight in Manila, January 1
    assert limits.day_of(late) == date(2026, 12, 31) and limits.month_of(late) == date(2026, 12, 1)
    assert limits.day_of(after) == date(2027, 1, 1) and limits.month_of(after) == date(2027, 1, 1)


def test_an_address_key_is_a_keyed_hash():
    key = limits.address_key("secret", "203.0.113.7")
    assert key == limits.address_key("secret", "203.0.113.7")
    assert key != limits.address_key("other", "203.0.113.7") and "203" not in key[:3] and len(key) == 32
