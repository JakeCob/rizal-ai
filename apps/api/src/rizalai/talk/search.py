"""Finding the passages for a question: plain retrieval by meaning, the
first of the four ways plan 018 names (plan 033).

The question's vector is compared with the stored vectors of three pools,
and the closest of each are returned together, closest first:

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

# What the first run with real models showed (plan 033, D60). With lines of
# 60 characters let in, "Who is Capitan Tiago?" was nearest to lines of talk
# that only name him ("Yes, sir!" answered Capitan Tiago), and the paragraph
# that describes him was never shown. From 250 characters up, the same
# question finds the novel's opening paragraph about him.
MIN_NOVEL_CHARS = 250
NOVEL_PER_POOL = 4
# The notes are a line or two each and 30 a language: all of them go along,
# about 1,200 tokens, so a fact of his life is never missed by the search
# ("Who were your parents?" was not near the note that names them). A cap,
# for the day there are more notes than a question should carry.
MAX_NOTES = 30


@dataclass(frozen=True)
class Found:
    passage: SourcePassage
    distance: float


async def search(
    session: AsyncSession,
    vector: list[float],
    lang: Literal["en", "tl"],
    *,
    novel_per_pool: int = NOVEL_PER_POOL,
    notes: int = MAX_NOTES,
    min_novel_chars: int = MIN_NOVEL_CHARS,
    chapter: int | None = None,
) -> list[Found]:
    """chapter: a chapter the question names (rizalai.talk.chapter). Its
    nearest passages are added to the rest, so a reader who says where to
    look is not answered from wherever the words happened to be nearer."""
    distance = SourcePassage.embedding.cosine_distance(vector)
    novel: list[Any] = [
        SourcePassage.work.in_(RIZALS_WORKS),
        SourcePassage.tags["kind"].astext == "body",
        func.length(SourcePassage.text) >= min_novel_chars,
    ]
    pools: list[tuple[int, list[Any]]] = [
        (novel_per_pool, [*novel, SourcePassage.translator.is_(None)]),
        (novel_per_pool, [*novel, SourcePassage.translator.is_not(None), SourcePassage.language == lang]),
        (notes, [SourcePassage.work == LIFE, SourcePassage.language == lang]),
    ]
    if chapter is not None:
        named = SourcePassage.chapter == chapter
        pools += [(per_pool, [*where, named]) for per_pool, where in pools[:2]]
    found: dict[Any, Found] = {}
    for per_pool, where in pools:
        stmt = (
            select(SourcePassage, distance.label("distance"))
            .where(SourcePassage.embedding.is_not(None), *where)
            .order_by(distance, SourcePassage.chapter, SourcePassage.paragraph_index)
            .limit(per_pool)
        )
        for passage, d in (await session.execute(stmt)).all():
            # A passage of the chapter named may be one of the nearest already.
            found.setdefault(passage.id, Found(passage=passage, distance=float(d)))
    return sorted(found.values(), key=lambda f: f.distance)
