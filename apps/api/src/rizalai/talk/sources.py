"""What the chat answers from (plan 033).

Two kinds of passage are in source_passages for it: the editions of the
novel, ingested long ago, and the site's notes on Rizal's life, loaded here
from content/sources/life.json. That file is built from the Life page's
own strings by the web's tests (apps/web/lib/talk/life-notes.ts), so the
page and the chat tell one story.

A note is the site's writing. It is stored with a translator of "rizalai"
and a license note that says so, and is_rizals_own() is false for it: the
chat may answer from a note and may never quote it as Rizal.
"""

import asyncio
import json
import logging
from dataclasses import dataclass
from pathlib import Path

from sqlalchemy import delete, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from rizalai.corpus.embeddings import Embedder
from rizalai.db.models import SourcePassage

log = logging.getLogger(__name__)

LIFE = "life"
SITE = "rizalai"
RIZALS_WORKS = frozenset({"noli", "fili", "essay", "letter"})
LIFE_LICENSE = (
    "Written for RizalAI from the standard biographies, for its Life page. "
    "The site's words, not Rizal's own words."
)


@dataclass(frozen=True)
class LifeNote:
    key: str
    en: str
    tl: str


def is_rizals_own(passage: SourcePassage) -> bool:
    """True for a passage in the words Rizal wrote: one of his works, in no one's translation."""
    return passage.work in RIZALS_WORKS and passage.translator is None


def load_life_notes(path: Path) -> list[LifeNote]:
    data = json.loads(path.read_text(encoding="utf-8"))
    return [LifeNote(key=n["key"], en=n["en"], tl=n["tl"]) for n in data["notes"]]


async def upsert_life_notes(session: AsyncSession, notes: list[LifeNote]) -> int:
    """Make the stored notes equal to the file's, in both languages. A note
    whose words changed loses its vector, so it is embedded again. Returns
    the number of rows the file stands for."""
    rows = 0
    for language in ("en", "tl"):
        for index, note in enumerate(notes, start=1):
            text = getattr(note, language)
            values = {
                "work": LIFE,
                "language": language,
                "translator": SITE,
                "chapter": 0,
                "paragraph_index": index,
                "text": text,
                "char_start": 0,
                "char_end": len(text),
                "tags": {"kind": "note", "key": note.key},
                "tag_source": "human",
                "license_note": LIFE_LICENSE,
            }
            existing = await session.scalar(
                select(SourcePassage).where(
                    SourcePassage.work == LIFE,
                    SourcePassage.language == language,
                    SourcePassage.chapter == 0,
                    SourcePassage.paragraph_index == index,
                )
            )
            if existing is None:
                await session.execute(insert(SourcePassage).values(**values))
            elif existing.text != text or existing.tags != values["tags"]:
                await session.execute(
                    update(SourcePassage)
                    .where(SourcePassage.id == existing.id)
                    .values(**values, embedding=None, sparse=None, embedding_model=None)
                )
            rows += 1
        await session.execute(
            delete(SourcePassage).where(
                SourcePassage.work == LIFE,
                SourcePassage.language == language,
                SourcePassage.paragraph_index > len(notes),
            )
        )
    await session.commit()
    return rows


async def embed_pending(session: AsyncSession, embedder: Embedder, batch_size: int = 32) -> int:
    """Embed every passage, of any work, that has no vector or has one from
    another model. Safe to run again: it picks up where it stopped."""
    model = getattr(embedder, "model", "unknown")
    ids = (
        await session.scalars(
            select(SourcePassage.id)
            .where((SourcePassage.embedding.is_(None)) | (SourcePassage.embedding_model != model))
            .order_by(
                SourcePassage.work,
                SourcePassage.language,
                SourcePassage.chapter,
                SourcePassage.paragraph_index,
            )
        )
    ).all()
    done = 0
    for start in range(0, len(ids), batch_size):
        batch = ids[start : start + batch_size]
        rows = (
            await session.execute(
                select(SourcePassage.id, SourcePassage.text).where(SourcePassage.id.in_(batch))
            )
        ).all()
        vectors = await asyncio.to_thread(embedder.embed, [text for _, text in rows])
        for (row_id, _), vec in zip(rows, vectors, strict=True):
            await session.execute(
                update(SourcePassage)
                .where(SourcePassage.id == row_id)
                .values(embedding=vec.dense, sparse=vec.sparse, embedding_model=vec.model)
            )
        await session.commit()
        done += len(rows)
        log.info("embedded %d/%d passages", done, len(ids))
    return done
