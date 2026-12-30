"""One question to Piso, from the request to the reply (plan 033).

In order: is the chat resting; find the passages; is the best of them in a
chapter the learner has not reached; count the message; ask the model, at
most twice; check the reply; send it. Each step that can refuse does so
before the next one costs anything.

No message is stored and none is logged: a log line here says that a reply
failed and why in the check's own words, never what was asked or answered
(SPEC.md 4.2). An exception's text can carry the model's output, so only
its type is logged.
"""

import asyncio
import logging
import uuid
from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from datetime import UTC, datetime

from sqlalchemy import any_, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from rizalai.contracts.talk import TalkAnswer, TalkIn, TalkOut, TalkPassage, TalkQuote
from rizalai.corpus.embeddings import Embedder
from rizalai.db.models import Lesson, SourcePassage, UserProgress
from rizalai.generation.llm import LLMClient, LLMError, generate_with_cost
from rizalai.talk import limits as limiting
from rizalai.talk.chapter import chapter_named
from rizalai.talk.check import Source, check_answer
from rizalai.talk.limits import Limits
from rizalai.talk.prompt import SYSTEM, PromptSource, TalkDraft, build_prompt
from rizalai.talk.search import Found, search
from rizalai.talk.sources import LIFE, is_rizals_own

log = logging.getLogger(__name__)

MAX_ATTEMPTS = 2

_WORK = {"noli": "Noli Me Tángere", "fili": "El Filibusterismo"}
# What a reader sees under "Where this comes from". The Tagalog is copy: the owner approves it.
_SOURCE = {
    "en": {
        ("es", None): "{work}, chapter {chapter}, in the Spanish of 1887",
        ("tl", "poblete_1909"): "{work}, chapter {chapter}, in Pascual Poblete's Tagalog translation of 1909",
        (
            "en",
            "derbyshire_1912",
        ): "{work}, chapter {chapter}, in Charles Derbyshire's English translation of 1912",
        LIFE: "RizalAI's notes on Rizal's life",
    },
    "tl": {
        ("es", None): "{work}, kabanata {chapter}, sa orihinal na Kastila (1887)",
        ("tl", "poblete_1909"): "{work}, kabanata {chapter}, sa salin sa Tagalog ni Pascual Poblete (1909)",
        (
            "en",
            "derbyshire_1912",
        ): "{work}, kabanata {chapter}, sa salin sa Ingles ni Charles Derbyshire (1912)",
        LIFE: "Mga tala ng RizalAI tungkol sa buhay ni Rizal",
    },
}
# What the model is told a source is. Never shown to a reader.
_WHERE = {
    ("es", None): "{work}, chapter {chapter}, the Spanish original of 1887",
    ("tl", "poblete_1909"): "{work}, chapter {chapter}, Pascual Poblete's Tagalog translation of 1909",
    ("en", "derbyshire_1912"): "{work}, chapter {chapter}, Charles Derbyshire's English translation of 1912",
}


class TalkUnavailableError(Exception):
    """No answer can be sent: a service failed, or two replies failed their checks."""


@dataclass
class TalkDeps:
    """What the chat needs from outside, so tests pass fakes (AGENTS.md)."""

    enabled: bool
    embedder: Embedder | None
    llm: LLMClient | None
    limits: Limits
    address_secret: str
    # Counted against the budget when the provider reports no cost for a call.
    cost_fallback_usd: float


def source_label(passage: SourcePassage, lang: str) -> str:
    labels = _SOURCE[lang]
    if passage.work == LIFE:
        return labels[LIFE]
    pattern = labels.get((passage.language, passage.translator), "{work}, {chapter}")
    return pattern.format(work=_WORK.get(passage.work, passage.work), chapter=passage.chapter)


def _prompt_source(label: str, passage: SourcePassage) -> PromptSource:
    if passage.work == LIFE:
        return PromptSource(
            label, passage.id, "note", "RizalAI's notes on his life", passage.language, passage.text
        )
    pattern = _WHERE.get((passage.language, passage.translator), "{work}, chapter {chapter}")
    where = pattern.format(work=_WORK.get(passage.work, passage.work), chapter=passage.chapter)
    if is_rizals_own(passage):
        return PromptSource(label, passage.id, "rizal", where, passage.language, passage.text)
    return PromptSource(label, passage.id, "translation", where, passage.language, passage.text)


async def chapters_reached(session: AsyncSession, user_id: uuid.UUID) -> int:
    """The last chapter of the novel this learner has read in a lesson, and
    0 for none. Filtered on the learner's id here, in code (AGENTS.md)."""
    stmt = (
        select(func.max(SourcePassage.chapter))
        .select_from(UserProgress)
        .join(Lesson, Lesson.id == UserProgress.lesson_id)
        .join(SourcePassage, SourcePassage.id == any_(Lesson.source_passage_ids))
        .where(
            UserProgress.user_id == user_id,
            (UserProgress.read_at.is_not(None)) | (UserProgress.completed_at.is_not(None)),
            SourcePassage.work != LIFE,
        )
    )
    return int(await session.scalar(stmt) or 0)


def _ahead(found: Found, reached: int) -> bool:
    """A passage of the novel past the chapter the learner would read next."""
    return found.passage.work != LIFE and found.passage.chapter > reached + 1


def _reply(
    draft: TalkDraft, labelled: dict[str, SourcePassage], lang: str
) -> tuple[TalkAnswer | None, list[str]]:
    """The answer a checked draft makes, or the reasons it makes none."""
    shown = {
        label: Source(id=p.id, text=p.text, rizals_own=is_rizals_own(p), note=p.work == LIFE)
        for label, p in labelled.items()
    }
    errors: list[str] = []
    if not draft.text.strip():
        errors.append("no words")
    if draft.kind != "answer":
        # Not knowing and declining rest on no source and carry no quote of his.
        checked = check_answer(draft.text, [], list(shown.values()))
        return (
            (None, errors + checked.errors)
            if errors or checked.errors
            else (TalkAnswer(text=checked.text, quotes=[], passages=[]), [])
        )

    claimed = []
    for i, quote in enumerate(draft.quotes):
        if quote.source in shown:
            claimed.append((quote.text, shown[quote.source]))
        else:
            errors.append(f"quote {i}: names a source that was not shown")
    checked = check_answer(draft.text, claimed, list(shown.values()))
    errors += checked.errors
    used = [label for label in dict.fromkeys(draft.used) if label in labelled]
    if not used:
        errors.append("names no source it rests on")
    if errors:
        return None, errors

    by_id = {p.id: p for p in labelled.values()}
    passages = {labelled[label].id: labelled[label] for label in used}
    for _, passage_id in checked.quotes:
        passages.setdefault(passage_id, by_id[passage_id])
    return (
        TalkAnswer(
            text=checked.text,
            quotes=[TalkQuote(text=text, passage_id=passage_id) for text, passage_id in checked.quotes],
            passages=[
                TalkPassage(id=p.id, text=p.text, source=source_label(p, lang), language=p.language)
                for p in passages.values()
            ],
        ),
        [],
    )


@dataclass
class Written:
    """What asking the model came to: an answer or none, and what it took."""

    answer: TalkAnswer | None
    # The kind of the reply that was accepted: answer, unknown or declined. None when none was.
    kind: str | None
    attempts: int
    cost_usd: float
    # Why replies were thrown away, in the checks' own words.
    errors: list[str]


async def write(
    llm: LLMClient,
    ask: TalkIn,
    found: list[Found],
    *,
    cost_fallback_usd: float,
    spent: Callable[[float], Awaitable[None]] | None = None,
) -> Written:
    """Ask the model for an answer from these passages, at most twice, and
    check each reply. spent is told the cost of each call as it is made, so
    the budget counts a call even when what follows it fails. The test set
    is scored through this same function (rizalai.talk.evaluate)."""
    labelled = {f"S{i}": f.passage for i, f in enumerate(found, start=1)}
    sources = [_prompt_source(label, passage) for label, passage in labelled.items()]
    history = [(turn.question, turn.answer) for turn in ask.history]
    written = Written(answer=None, kind=None, attempts=0, cost_usd=0.0, errors=[])
    for attempt in range(1, MAX_ATTEMPTS + 1):
        written.attempts = attempt
        user = build_prompt(
            question=ask.question, lang=ask.lang, history=history, sources=sources, failed=attempt > 1
        )
        try:
            draft, reported = await generate_with_cost(llm, SYSTEM, user, TalkDraft)
        except LLMError as exc:
            # The text of the error can hold the model's output: log its type only.
            log.warning("talk: the model gave no usable reply (attempt %d, %s)", attempt, type(exc).__name__)
            # A call that was made is counted at what it cost, also when its reply was of no use.
            draft, reported = None, exc.cost
        cost = cost_fallback_usd if reported is None else reported
        written.cost_usd += cost
        if spent is not None:
            await spent(cost)
        if draft is None:
            written.errors.append("the model gave no usable reply")
            continue
        reply, errors = _reply(draft, labelled, ask.lang)
        if reply is not None:
            written.answer, written.kind = reply, draft.kind
            return written
        written.errors += errors
        log.warning("talk: a reply failed its checks (attempt %d): %s", attempt, "; ".join(errors))
    return written


async def answer(
    session: AsyncSession,
    *,
    user_id: uuid.UUID,
    address: str,
    ask: TalkIn,
    deps: TalkDeps,
    now: datetime | None = None,
) -> TalkOut:
    assert deps.embedder is not None and deps.llm is not None
    now = now or datetime.now(UTC)
    user_key = str(user_id)
    addr_key = limiting.address_key(deps.address_secret, address)

    opens = await limiting.resting(session, deps.limits, user_key, addr_key, now)
    if opens:
        return TalkOut(status="resting", opens=opens)

    try:
        vector = (await asyncio.to_thread(deps.embedder.embed, [ask.question]))[0].dense
    except Exception as exc:
        log.warning("talk: the embeddings service failed (%s)", type(exc).__name__)
        raise TalkUnavailableError from exc
    chapter = chapter_named(ask.question)
    found = await search(session, vector, ask.lang, chapter=chapter)

    if not ask.allow_spoilers and found:
        reached = await chapters_reached(session, user_id)
        # A chapter asked for by its number is where the answer would come from, whatever is nearest.
        if _ahead(found[0], reached) or (chapter is not None and chapter > reached + 1):
            return TalkOut(status="spoiler_warning")
        found = [f for f in found if not _ahead(f, reached)]

    opens = await limiting.count_message(session, deps.limits, user_key, addr_key, now)
    await session.commit()
    if opens:
        return TalkOut(status="resting", opens=opens)

    async def spent(usd: float) -> None:
        await limiting.add_cost(session, now, usd)
        await session.commit()

    written = await write(deps.llm, ask, found, cost_fallback_usd=deps.cost_fallback_usd, spent=spent)
    if written.answer is None:
        raise TalkUnavailableError
    return TalkOut(status="answered", answer=written.answer)
