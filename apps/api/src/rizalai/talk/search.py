"""Finding the passages for a question: plain retrieval by meaning, the
first of the four ways plan 018 names (plan 033).

The question's vector is compared with the stored vectors of three pools,
and the closest few of each are returned together, closest first:

- Rizal's own text (Spanish). It is always searched, because only it may
  be quoted, and bge-m3 puts a Tagalog question near the Spanish it asks of.
- The translation in the reader's language, which the model reads more
  surely than Spanish of 1887.
- The site's notes on his life, in the reader's language.

Pools and not one list, because one list is filled by whichever edition
has the most paragraphs near the question, and a life question would get
no note. No index: the corpus is some thousands of rows, and an exact
scan is a few milliseconds (docs/tech-debt.md).
"""

from dataclasses import dataclass
from typing import Any, Literal

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from rizalai.db.models import SourcePassage
from rizalai.talk.sources import LIFE, RIZALS_WORKS

PER_POOL = 3
# A line of a few words ("Yes, sir!") is near every question and says nothing.
MIN_NOVEL_CHARS = 60


@dataclass(frozen=True)
class Found:
    passage: SourcePassage
    distance: float


async def search(
    session: AsyncSession, vector: list[float], lang: Literal["en", "tl"], per_pool: int = PER_POOL
) -> list[Found]:
    distance = SourcePassage.embedding.cosine_distance(vector)
    novel: list[Any] = [
        SourcePassage.work.in_(RIZALS_WORKS),
        SourcePassage.tags["kind"].astext == "body",
        func.length(SourcePassage.text) >= MIN_NOVEL_CHARS,
    ]
    pools: list[list[Any]] = [
        [*novel, SourcePassage.translator.is_(None)],
        [*novel, SourcePassage.translator.is_not(None), SourcePassage.language == lang],
        [SourcePassage.work == LIFE, SourcePassage.language == lang],
    ]
    found: list[Found] = []
    for where in pools:
        stmt = (
            select(SourcePassage, distance.label("distance"))
            .where(SourcePassage.embedding.is_not(None), *where)
            .order_by(distance, SourcePassage.chapter, SourcePassage.paragraph_index)
            .limit(per_pool)
        )
        found += [Found(passage=p, distance=float(d)) for p, d in (await session.execute(stmt)).all()]
    return sorted(found, key=lambda f: f.distance)
