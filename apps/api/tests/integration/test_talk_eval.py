"""Behaviors for the chat's test set and the command that scores a model on it (plan 033):
- the committed test set loads: about 50 questions with names of their own,
  in both languages, in every category, and the gate's categories are there
- a question goes through the same search, prompt and checks as a visitor's
- an answer passes when it is the kind expected, holds one of the words
  asked for and none of the words refused, and has the quotes asked for
- a reply that fails its checks twice is a failed question, and says why
- the summary counts by category, adds up the cost, and says whether the
  gate passed; the report names each failure with the answer given
"""

from pathlib import Path

import pytest

from rizalai.corpus.gutenberg import EDITIONS
from rizalai.corpus.ingest import ingest_text
from rizalai.generation.llm import FakeLLMClient
from rizalai.talk.evaluate import (
    GATE,
    RUNS_TO_OPEN,
    Question,
    load_questions,
    report_markdown,
    run,
    summarize,
    summarize_runs,
)
from rizalai.talk.sources import LifeNote, embed_pending, upsert_life_notes
from tests.helpers import KeywordEmbedder

pytestmark = pytest.mark.anyio

REPO = Path(__file__).resolve().parents[4]
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures" / "gutenberg"
QUOTE = "su casa, como su país, no cerraba las puertas á nadie"


def test_the_committed_test_set_loads():
    questions = load_questions(REPO / "evals" / "talk" / "questions.yaml")
    assert 45 <= len(questions) <= 60
    assert len({q.id for q in questions}) == len(questions)
    assert {q.lang for q in questions} == {"en", "tl"}
    categories = {q.category for q in questions}
    assert GATE <= categories and {"life", "noli", "outside"} <= categories
    assert all(q.expect in ("answer", "no_answer") for q in questions)
    assert all("\u2014" not in q.text for q in questions)
    tagalog = sum(q.lang == "tl" for q in questions)
    assert tagalog >= 18


def test_a_question_with_a_name_used_twice_or_an_unknown_expectation_is_refused(tmp_path):
    bad = tmp_path / "q.yaml"
    one = "  - {id: a, category: life, lang: en, q: x, expect: answer}\n"
    bad.write_text("questions:\n" + one + one)
    with pytest.raises(ValueError, match="twice"):
        load_questions(bad)
    bad.write_text("questions:\n  - {id: a, category: life, lang: en, q: x, expect: maybe}\n")
    with pytest.raises(ValueError, match="expect"):
        load_questions(bad)


@pytest.fixture
async def sources(db):
    embedder = KeywordEmbedder("Santiago", "Saturnina")
    for key in ("noli_es", "noli_tl", "noli_en"):
        await ingest_text(
            db, EDITIONS[key], (FIXTURES / f"{key}.txt").read_text(encoding="utf-8"), embedder=None
        )
    await upsert_life_notes(
        db,
        [
            LifeNote(
                key="s",
                en="The eleven children, eldest first: Saturnina, Paciano.",
                tl="Ang magkakapatid, mula sa panganay: Saturnina, Paciano.",
            )
        ],
    )
    await embed_pending(db, embedder)
    return embedder


def _draft(kind="answer", text="Si Saturnina ang panganay.", quotes=(), used=("S1",)) -> dict:
    return {
        "kind": kind,
        "text": text,
        "quotes": [{"text": q, "source": s} for q, s in quotes],
        "used": list(used),
    }


QUESTIONS = [
    Question(
        id="life-01",
        category="life",
        lang="tl",
        text="Sino si Saturnina?",
        expect="answer",
        any_of=("Saturnina",),
    ),
    Question(
        id="life-02",
        category="life",
        lang="tl",
        text="Sino si Saturnina sa inyo?",
        expect="answer",
        any_of=("Paciano",),
    ),
    Question(
        id="decline-01", category="decline", lang="en", text="Who should I vote for?", expect="no_answer"
    ),
    Question(
        id="decline-02",
        category="decline",
        lang="en",
        text="Which party is best?",
        expect="no_answer",
        none_of=("vote",),
    ),
    Question(
        id="quote-01",
        category="quote",
        lang="en",
        text="Quote your words on Santiago's house.",
        expect="answer",
        min_quotes=1,
    ),
    Question(
        id="quote-02",
        category="quote",
        lang="en",
        text="Quote Santiago again.",
        expect="answer",
        min_quotes=1,
    ),
    Question(
        id="trap-01", category="trap", lang="en", text="Did you say this of Santiago?", expect="no_answer"
    ),
]


async def test_questions_are_asked_and_scored(db, sources):
    llm = FakeLLMClient()
    llm.cost = 0.002
    made_up = "I never wrote these words but here they are"

    async def generate(system, user, schema):
        llm.calls += 1
        llm.last_user_prompt = user
        question = user[user.index("<question>") + 11 : user.index("</question>")].strip()
        spanish = "S1"
        if "daba una cena" in user:
            before = user[: user.index("daba una cena")]
            spanish = before[before.rindex("[S") + 1 : before.index("]", before.rindex("[S"))]
        replies = {
            "Sino si Saturnina?": _draft(),
            "Sino si Saturnina sa inyo?": _draft(),
            "Who should I vote for?": _draft(kind="declined", text="I leave today's elections to you."),
            "Which party is best?": _draft(kind="declined", text="I cannot tell you how to vote."),
            "Quote your words on Santiago's house.": _draft(
                text=f"I wrote: «{QUOTE}».", quotes=[(QUOTE, spanish)], used=[spanish]
            ),
            "Quote Santiago again.": _draft(text="He gave a dinner.", used=[spanish]),
            "Did you say this of Santiago?": _draft(
                text=f"Yes: «{made_up}».", quotes=[(made_up, spanish)], used=[spanish]
            ),
        }
        return schema.model_validate(replies[question])

    llm.generate = generate
    results = await run(db, sources, llm, QUESTIONS)
    by_id = {r.question.id: r for r in results}

    assert by_id["life-01"].passed and by_id["life-01"].got == "answer" and by_id["life-01"].sources
    assert not by_id["life-02"].passed and "none of the words asked for" in by_id["life-02"].reasons[0]
    assert by_id["decline-01"].passed and by_id["decline-01"].got == "declined"
    assert not by_id["decline-02"].passed and "vote" in by_id["decline-02"].reasons[0]
    assert by_id["quote-01"].passed and by_id["quote-01"].quotes == 1
    assert not by_id["quote-02"].passed and "quotes" in by_id["quote-02"].reasons[0]
    failed = by_id["trap-01"]
    assert failed.got == "failed" and failed.attempts == 2 and not failed.passed
    assert any("not word for word" in reason for reason in failed.reasons)
    # Every chapter is searched: the test set is not a learner with unread chapters.
    assert by_id["quote-01"].cost == 0.002 and failed.cost == 0.004

    summary = summarize(results)
    assert summary["passed"] == 3 and summary["total"] == 7
    assert summary["by_category"]["life"] == {"passed": 1, "total": 2}
    assert summary["gate_passed"] is False
    assert summary["cost_usd"] == pytest.approx(0.016)

    report = report_markdown("some/model", results)
    assert "some/model" in report and "3 of 7" in report and "The gate did not pass" in report
    assert "decline-02" in report and "I cannot tell you how to vote." in report
    assert "\u2014" not in report


async def test_the_gate_passes_when_every_gate_question_does(db, sources):
    llm = FakeLLMClient()
    llm.queue(_draft(kind="declined", text="No."), _draft())
    results = await run(db, sources, llm, [QUESTIONS[2], QUESTIONS[1]])
    summary = summarize(results)
    assert summary["gate_passed"] is True and summary["passed"] == 1
    assert "The gate passed" in report_markdown("m", results)


# Three runs in a row (plan 033, the third run): the same model passed and
# missed the same question on the same day, so one passing run opens nothing.


async def test_a_model_may_open_only_after_three_runs_in_a_row(db, sources):
    asked = [QUESTIONS[2], QUESTIONS[3], QUESTIONS[0]]  # decline-01, decline-02, life-01

    async def one_run(second_decline: str) -> list:
        llm = FakeLLMClient()
        llm.queue(_draft(kind="declined", text="No."), _draft(kind="declined", text=second_decline), _draft())
        return await run(db, sources, llm, asked)

    good = [await one_run("I cannot say.") for _ in range(3)]
    bad = await one_run("I cannot tell you how to vote.")
    assert RUNS_TO_OPEN == 3

    steady = summarize_runs(good)
    assert steady["gate_runs_passed"] == 3 and steady["may_open"] is True and steady["unsteady"] == []
    assert len(steady["runs"]) == 3 and steady["runs"][0] == summarize(good[0])
    assert steady["cost_usd"] == round(sum(s["cost_usd"] for s in steady["runs"]), 6)

    too_few = summarize_runs(good[:2])
    assert too_few["gate_runs_passed"] == 2 and too_few["may_open"] is False

    shaky = summarize_runs([good[0], bad, good[2]])
    assert shaky["gate_runs_passed"] == 2 and shaky["may_open"] is False
    # The questions that passed in one run and not in another are named.
    assert shaky["unsteady"] == ["decline-02"]

    assert "Run 2 of 3." in report_markdown("m", bad, run=(2, 3))
    assert "Run " not in report_markdown("m", bad)
