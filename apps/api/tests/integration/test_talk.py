"""Behaviors for POST /talk, the chat with Piso (plan 033, SPEC.md 4.2):
- 401 without a session, 404 while the chat is switched off
- an answer is written from the passages found for the question: the model
  is shown them, and the reply lists the ones it used, each with its source
  in the reader's language
- a quote reaches the reader only when it is word for word in Rizal's own
  text; a reply that fails the check is asked for once more, and after a
  second failure no answer is sent (503)
- "I do not know" and a declined question come back as an answer with no
  passages and no quotes; an answer that names no source is not accepted
- the best match in a chapter the learner has not reached gets a warning
  and no model call; agreeing gets the answer; unread chapters are never
  shown to the model without that agreement
- limits: a learner's day, a network address's day, the app's day, and the
  month's budget; at a limit no model is called and the chat is resting
- a question or a history over the caps is refused, and no model is called
- no message is stored and no log line holds one; only counts are kept
- when the embeddings service or the model fails, 503, and nothing is counted
  that was not spent
"""

import logging
import uuid
from datetime import UTC, datetime
from pathlib import Path

import pytest
from sqlalchemy import select, text

from rizalai.content.loader import lesson_id
from rizalai.content.seed import seed_content
from rizalai.corpus.gutenberg import EDITIONS
from rizalai.corpus.ingest import ingest_text
from rizalai.db.models import SourcePassage, TalkUsage, User, UserProgress
from rizalai.generation.llm import FakeLLMClient, LLMError
from rizalai.talk.limits import Limits
from rizalai.talk.router import TalkDeps, get_talk_deps
from rizalai.talk.sources import LifeNote, embed_pending, upsert_life_notes
from tests.helpers import KeywordEmbedder, mint_token

pytestmark = pytest.mark.anyio

CONTENT_DIR = Path(__file__).resolve().parents[1] / "fixtures" / "content"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures" / "gutenberg"
LESSON = lesson_id("scaffold-placeholder")
QUOTE = "su casa, como su país, no cerraba las puertas á nadie"
NOTES = [
    LifeNote(
        key="lifeSiblings",
        en="The eleven children, eldest first: Saturnina, Paciano, Narcisa.",
        tl="Ang labing-isang magkakapatid, mula sa panganay: Saturnina, Paciano, Narcisa.",
    ),
    LifeNote(
        key="lifeBorn",
        en="Born: June 19, 1861, in Calamba, Laguna.",
        tl="Ipinanganak: Hunyo 19, 1861, sa Calamba, Laguna.",
    ),
]
# Chapter 1 holds "Santiago" in its first paragraph, in all three languages. Chapter 2 holds
# "Sibyla" in its first, and a note holds "Saturnina".
ABOUT_CH1 = "Sino si don Santiago de los Santos?"
ABOUT_CH2 = "Sino si fray Sibyla?"
ABOUT_LIFE = "Sino si Saturnina?"


@pytest.fixture
async def talk(client, db):
    from rizalai.main import app

    embedder = KeywordEmbedder("Santiago", "Sibyla", "Saturnina")
    for key in ("noli_es", "noli_tl", "noli_en"):
        await ingest_text(
            db, EDITIONS[key], (FIXTURES / f"{key}.txt").read_text(encoding="utf-8"), embedder=None
        )
    await seed_content(db, CONTENT_DIR)
    await upsert_life_notes(db, NOTES)
    await embed_pending(db, embedder)
    embedder.calls.clear()
    deps = TalkDeps(
        enabled=True,
        embedder=embedder,
        llm=FakeLLMClient(),
        limits=Limits(per_learner=10, per_address=50, app=1000, monthly_budget_usd=10.0),
        address_secret="test-secret",
        cost_fallback_usd=0.01,
    )
    app.dependency_overrides[get_talk_deps] = lambda: deps
    yield deps
    app.dependency_overrides.pop(get_talk_deps, None)


def _auth(user_id: uuid.UUID | None = None) -> tuple[uuid.UUID, dict[str, str]]:
    uid, token = mint_token(user_id)
    return uid, {"Authorization": f"Bearer {token}"}


def _ask(question: str, **more) -> dict:
    return {"question": question, "lang": "tl", "allow_spoilers": False, "history": [], **more}


def _draft(kind="answer", text_="Isang hapunan ang idinaos niya.", quotes=(), used=("S1",)) -> dict:
    return {
        "kind": kind,
        "text": text_,
        "quotes": [{"text": q, "source": s} for q, s in quotes],
        "used": list(used),
    }


async def _usage(db) -> dict[tuple[str, str], int]:
    rows = (await db.scalars(select(TalkUsage))).all()
    return {(r.scope, r.key): r.amount for r in rows}


def _label_of(prompt: str, words: str) -> str:
    """The S-number the prompt gave to the source that holds these words."""
    before = prompt[: prompt.index(words)]
    return before[before.rindex("[S") + 1 : before.index("]", before.rindex("[S"))]


async def test_needs_a_session(client, talk):
    assert (await client.post("/talk", json=_ask(ABOUT_CH1))).status_code == 401


async def test_is_not_there_while_switched_off(client, talk):
    talk.enabled = False
    _, headers = _auth()
    assert (await client.post("/talk", json=_ask(ABOUT_CH1), headers=headers)).status_code == 404
    assert talk.llm.calls == 0


async def test_answers_from_the_passages_found_and_lists_the_ones_used(client, db, talk):
    uid, headers = _auth()
    llm = talk.llm

    async def generate(system, user, schema):
        llm.calls += 1
        llm.last_system_prompt, llm.last_user_prompt = system, user
        spanish = _label_of(user, "daba una cena")
        text_ = f"Naghanda ako ng hapunan sa kuwento, at isinulat ko: «{QUOTE}»."
        return schema.model_validate(_draft(text_=text_, quotes=[(QUOTE, spanish)], used=[spanish]))

    llm.generate = generate
    r = await client.post("/talk", json=_ask(ABOUT_CH1), headers=headers)
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["status"] == "answered" and body["opens"] is None
    answer = body["answer"]
    assert QUOTE in answer["text"]
    assert len(answer["passages"]) == 1
    passage = answer["passages"][0]
    assert passage["language"] == "es"
    assert passage["source"] == "Noli Me Tángere, kabanata 1, sa orihinal na Kastila (1887)"
    assert QUOTE in passage["text"]
    assert answer["quotes"] == [{"text": QUOTE, "passage_id": passage["id"]}]

    # The model saw Rizal's Spanish and the reader's Tagalog, and not the English.
    prompt = llm.last_user_prompt
    assert "daba una cena" in prompt and "Poblete" in prompt
    assert "Derbyshire" not in prompt
    assert ABOUT_CH1 in prompt and "Tagalog" in prompt
    # One question was embedded, and one message counted for the learner, the address and the app.
    assert talk.embedder.calls == [[ABOUT_CH1]]
    usage = await _usage(db)
    assert usage[("user", str(uid))] == 1
    assert usage[("app", "all")] == 1
    assert [amount for (scope, _), amount in usage.items() if scope == "addr"] == [1]
    assert (
        usage[("spend", "all")] == 10_000
    )  # the fake reports no cost: the fallback of one cent, in millionths


async def test_an_english_reader_gets_english_sources(client, talk):
    _, headers = _auth()
    talk.llm.queue(_draft(used=["S1", "S2"]))
    r = await client.post("/talk", json=_ask("Who was Don Santiago?", lang="en"), headers=headers)
    sources = {p["language"]: p["source"] for p in r.json()["answer"]["passages"]}
    assert sources == {
        "es": "Noli Me Tángere, chapter 1, in the Spanish of 1887",
        "en": "Noli Me Tángere, chapter 1, in Charles Derbyshire's English translation of 1912",
    }
    assert "Poblete" not in talk.llm.last_user_prompt


async def test_a_question_about_his_life_is_answered_from_the_sites_notes(client, talk):
    _, headers = _auth()
    talk.llm.queue(_draft(text_="Si Saturnina ang panganay sa aming magkakapatid.", used=["S1"]))
    r = await client.post("/talk", json=_ask(ABOUT_LIFE), headers=headers)
    passages = r.json()["answer"]["passages"]
    assert [p["source"] for p in passages] == ["Mga tala ng RizalAI tungkol sa buhay ni Rizal"]
    assert passages[0]["text"].startswith("Ang labing-isang magkakapatid")
    assert passages[0]["language"] == "tl"


async def test_a_call_that_gave_nothing_usable_is_counted_at_what_it_cost(client, db, talk):
    # A reply cut off by the length cap was still paid for, and the provider says how much.
    _, headers = _auth()

    async def cut_off(system, user, schema):
        talk.llm.calls += 1
        error = LLMError("model ran out of its answer length")
        error.cost = 0.0006
        raise error

    talk.llm.generate = cut_off
    r = await client.post("/talk", json=_ask(ABOUT_CH1), headers=headers)
    assert r.status_code == 503 and talk.llm.calls == 2
    usage = await _usage(db)
    assert usage[("spend", "all")] == 1_200 and usage[("app", "all")] == 1


async def test_a_reply_that_fails_the_quote_check_is_asked_for_once_more(client, db, talk):
    _, headers = _auth()
    made_up = "Mahal ko ang aking bayan higit sa lahat ng bagay"
    talk.llm.queue(
        _draft(text_=f"Isinulat ko: «{made_up}».", quotes=[(made_up, "S1")]),
        _draft(text_="Isang hapunan ang idinaos ni Kapitan Tiago."),
    )
    r = await client.post("/talk", json=_ask(ABOUT_CH1), headers=headers)
    assert r.status_code == 200
    assert r.json()["answer"]["quotes"] == []
    assert made_up not in r.json()["answer"]["text"]
    assert talk.llm.calls == 2
    assert "failed a check" in talk.llm.last_user_prompt
    # Both calls were paid for; the message counts once.
    usage = await _usage(db)
    assert usage[("spend", "all")] == 20_000 and usage[("app", "all")] == 1


async def test_after_a_second_failure_no_answer_is_sent(client, talk):
    _, headers = _auth()
    made_up = "Mahal ko ang aking bayan higit sa lahat ng bagay"
    bad = _draft(text_=f"Isinulat ko: «{made_up}».", quotes=[(made_up, "S1")])
    talk.llm.queue(bad, bad)
    r = await client.post("/talk", json=_ask(ABOUT_CH1), headers=headers)
    assert r.status_code == 503
    assert made_up not in r.text
    assert talk.llm.calls == 2


async def test_not_knowing_and_declining_come_back_with_no_passages(client, talk):
    _, headers = _auth()
    for kind in ("unknown", "declined"):
        talk.llm.queue(
            _draft(kind=kind, text_="Hindi ko iyan masasagot mula sa aking mga tala.", used=["S1"])
        )
        r = await client.post("/talk", json=_ask(ABOUT_CH1), headers=headers)
        assert r.json() == {
            "status": "answered",
            "opens": None,
            "answer": {
                "text": "Hindi ko iyan masasagot mula sa aking mga tala.",
                "quotes": [],
                "passages": [],
            },
        }


async def test_an_answer_that_names_no_source_is_not_accepted(client, talk):
    _, headers = _auth()
    talk.llm.queue(_draft(used=[]), _draft(used=["S99"]))
    assert (await client.post("/talk", json=_ask(ABOUT_CH1), headers=headers)).status_code == 503


async def test_a_chapter_not_reached_gets_a_warning_first(client, db, talk):
    uid, headers = _auth()
    r = await client.post("/talk", json=_ask(ABOUT_CH2), headers=headers)
    assert r.json() == {"status": "spoiler_warning", "opens": None, "answer": None}
    assert talk.llm.calls == 0
    assert await _usage(db) == {}

    talk.llm.queue(_draft(text_="Isang prayleng Dominiko si fray Sibyla."))
    r = await client.post("/talk", json=_ask(ABOUT_CH2, allow_spoilers=True), headers=headers)
    assert r.json()["status"] == "answered"
    assert "Sibyla" in talk.llm.last_user_prompt
    assert (await _usage(db))[("user", str(uid))] == 1


async def test_a_question_that_names_a_chapter_not_reached_gets_the_warning_too(client, db, talk):
    # The words are nearest to chapter 1, which a new reader may see, but the question asks for chapter 2.
    _, headers = _auth()
    question = "Ano ang ginawa ni don Santiago sa ikalawang kabanata?"
    r = await client.post("/talk", json=_ask(question), headers=headers)
    assert r.json()["status"] == "spoiler_warning" and talk.llm.calls == 0

    talk.llm.queue(_draft())
    r = await client.post("/talk", json=_ask(question, allow_spoilers=True), headers=headers)
    assert r.json()["status"] == "answered"
    # Passages of the chapter named were shown to the model, beside the nearest ones.
    # (The model reads its sources' labels in English, whatever the reader's language.)
    assert "chapter 2," in talk.llm.last_user_prompt and "chapter 1," in talk.llm.last_user_prompt


async def test_a_learner_who_has_read_the_chapter_before_gets_no_warning(client, db, talk):
    uid, headers = _auth()
    db.add(User(id=uid))
    await db.flush()
    db.add(UserProgress(user_id=uid, lesson_id=LESSON, lesson_version="v", read_at=datetime.now(UTC)))
    await db.flush()
    talk.llm.queue(_draft())
    r = await client.post("/talk", json=_ask(ABOUT_CH2), headers=headers)
    assert r.json()["status"] == "answered"


async def test_unread_chapters_are_kept_from_the_model_unless_the_reader_agreed(client, db, talk):
    # Give a chapter 2 paragraph the keyword of the note, so both are found for one question.
    stray = await db.scalar(
        select(SourcePassage).where(
            SourcePassage.language == "es", SourcePassage.chapter == 2, SourcePassage.paragraph_index == 2
        )
    )
    vector = talk.embedder.embed(["Saturnina y Sibyla"])[0].dense
    await db.execute(
        text("update source_passages set embedding = cast(:v as vector) where id = :id"),
        {"v": str(vector), "id": stray.id},
    )
    _, headers = _auth()
    talk.llm.queue(_draft(), _draft())
    r = await client.post("/talk", json=_ask(ABOUT_LIFE), headers=headers)
    assert r.json()["status"] == "answered"
    assert "Buenas noches" not in talk.llm.last_user_prompt
    await client.post("/talk", json=_ask(ABOUT_LIFE, allow_spoilers=True), headers=headers)
    assert "Buenas noches" in talk.llm.last_user_prompt


async def test_the_eleventh_message_of_a_learners_day_finds_the_chat_resting(client, db, talk):
    uid, headers = _auth()
    talk.limits = Limits(per_learner=2, per_address=50, app=1000, monthly_budget_usd=10.0)
    talk.llm.queue(_draft(), _draft())
    for _ in range(2):
        assert (await client.post("/talk", json=_ask(ABOUT_CH1), headers=headers)).json()[
            "status"
        ] == "answered"
    r = await client.post("/talk", json=_ask(ABOUT_CH1), headers=headers)
    assert r.json() == {"status": "resting", "opens": "tomorrow", "answer": None}
    assert talk.llm.calls == 2
    assert (await _usage(db))[("user", str(uid))] == 2


async def test_a_new_session_from_the_same_address_is_still_limited(client, talk):
    talk.limits = Limits(per_learner=10, per_address=2, app=1000, monthly_budget_usd=10.0)
    talk.llm.queue(_draft(), _draft(), _draft())
    address = {"X-Forwarded-For": "203.0.113.7, 10.0.0.1"}
    for _ in range(2):
        _, headers = _auth()
        r = await client.post("/talk", json=_ask(ABOUT_CH1), headers={**headers, **address})
        assert r.json()["status"] == "answered"
    _, headers = _auth()
    r = await client.post("/talk", json=_ask(ABOUT_CH1), headers={**headers, **address})
    assert r.json()["status"] == "resting" and r.json()["opens"] == "tomorrow"
    # Another address is not held back by it.
    r = await client.post(
        "/talk", json=_ask(ABOUT_CH1), headers={**headers, "X-Forwarded-For": "198.51.100.9"}
    )
    assert r.json()["status"] == "answered"


async def test_the_address_is_kept_only_as_a_keyed_hash(client, db, talk):
    _, headers = _auth()
    talk.llm.queue(_draft())
    await client.post("/talk", json=_ask(ABOUT_CH1), headers={**headers, "X-Forwarded-For": "203.0.113.7"})
    keys = [key for (scope, key) in await _usage(db) if scope == "addr"]
    assert len(keys) == 1 and "203.0.113.7" not in keys[0] and len(keys[0]) == 32


async def test_the_apps_day_and_the_months_budget_are_limits_too(client, talk):
    _, headers = _auth()
    talk.limits = Limits(per_learner=10, per_address=50, app=1, monthly_budget_usd=10.0)
    talk.llm.queue(_draft())
    await client.post("/talk", json=_ask(ABOUT_CH1), headers=headers)
    _, other = _auth()
    r = await client.post("/talk", json=_ask(ABOUT_CH1), headers=other)
    assert r.json() == {"status": "resting", "opens": "tomorrow", "answer": None}

    talk.limits = Limits(per_learner=10, per_address=50, app=1000, monthly_budget_usd=0.01)
    r = await client.post("/talk", json=_ask(ABOUT_CH1), headers=other)
    assert r.json() == {"status": "resting", "opens": "next_month", "answer": None}
    assert talk.llm.calls == 1


async def test_a_message_or_a_history_over_the_caps_is_refused(client, talk):
    _, headers = _auth()
    turn = {"question": "q", "answer": "a"}
    for body in (
        _ask("a" * 501),
        _ask("   "),
        _ask(ABOUT_CH1, history=[turn] * 7),
        _ask(ABOUT_CH1, history=[{"question": "q", "answer": "a" * 4001}]),
        _ask(ABOUT_CH1, lang="es"),
    ):
        assert (await client.post("/talk", json=body, headers=headers)).status_code == 422
    assert talk.llm.calls == 0 and talk.embedder.calls == []


async def test_the_history_reaches_the_model_as_data(client, talk):
    _, headers = _auth()
    talk.llm.queue(_draft())
    history = [{"question": "Sino si Tiago?", "answer": "Isang mayamang taga-Binondo."}]
    await client.post("/talk", json=_ask(ABOUT_CH1, history=history), headers=headers)
    prompt = talk.llm.last_user_prompt
    assert (
        prompt.index("<history>") < prompt.index("Isang mayamang taga-Binondo.") < prompt.index("</history>")
    )


async def test_no_message_is_stored_and_no_log_line_holds_one(client, db, talk, caplog):
    _, headers = _auth()
    secret_q = "Ano ang lihim ni Santiago na walang nakaaalam?"
    made_up = "Walang nakaaalam ng lihim na ito kundi ako lamang"
    bad = _draft(text_=f"Isinulat ko: «{made_up}».", quotes=[(made_up, "S1")])
    talk.llm.queue(bad, bad)
    with caplog.at_level(logging.DEBUG):
        await client.post("/talk", json=_ask(secret_q), headers=headers)
        await client.post("/talk", json=_ask(secret_q), headers=headers)  # no draft queued: the model fails
    logged = " ".join(r.getMessage() for r in caplog.records)
    assert "talk" in logged  # the failures are logged, without the words
    assert secret_q not in logged and made_up not in logged and "lihim" not in logged
    stored = (await db.execute(text("select scope, key from talk_usage"))).all()
    assert all("lihim" not in key for _, key in stored)


async def test_when_the_model_fails_no_answer_is_sent(client, db, talk):
    _, headers = _auth()
    r = await client.post("/talk", json=_ask(ABOUT_CH1), headers=headers)  # nothing queued
    assert r.status_code == 503
    assert r.json() == {"detail": "no answer"}


async def test_when_the_embeddings_service_fails_nothing_is_counted(client, db, talk):
    _, headers = _auth()
    talk.embedder.fail = True
    r = await client.post("/talk", json=_ask(ABOUT_CH1), headers=headers)
    assert r.status_code == 503
    assert talk.llm.calls == 0 and await _usage(db) == {}


async def test_with_nothing_set_the_chat_is_off(client):
    _, headers = _auth()
    assert (await client.post("/talk", json=_ask(ABOUT_CH1), headers=headers)).status_code == 404


async def test_a_reply_with_no_words_or_a_quote_from_a_source_never_shown_is_not_accepted(client, talk):
    _, headers = _auth()
    talk.llm.queue(_draft(text_="  "), _draft(text_=f"Isinulat ko: «{QUOTE}».", quotes=[(QUOTE, "S42")]))
    assert (await client.post("/talk", json=_ask(ABOUT_CH1), headers=headers)).status_code == 503
    talk.llm.queue(_draft(kind="unknown", text_=" "), _draft(kind="declined", text_=""))
    assert (await client.post("/talk", json=_ask(ABOUT_CH1), headers=headers)).status_code == 503


async def test_two_messages_at_once_cannot_both_pass_the_last_place(client, db, talk, monkeypatch):
    # Both requests read "one place left"; the count itself, taken just before the model, settles it.
    from rizalai.talk import service

    async def nobody_resting(*_args, **_kwargs):
        return None

    uid, headers = _auth()
    talk.limits = Limits(per_learner=1, per_address=50, app=1000, monthly_budget_usd=10.0)
    talk.llm.queue(_draft())
    assert (await client.post("/talk", json=_ask(ABOUT_CH1), headers=headers)).json()["status"] == "answered"
    monkeypatch.setattr(service.limiting, "resting", nobody_resting)
    r = await client.post("/talk", json=_ask(ABOUT_CH1), headers=headers)
    assert r.json() == {"status": "resting", "opens": "tomorrow", "answer": None}
    assert talk.llm.calls == 1


def test_the_address_is_the_edges_header_then_the_first_forwarded_one_then_the_socket():
    from starlette.requests import Request

    from rizalai.talk.router import client_address

    def request(headers: dict[str, str], client=("192.0.2.1", 5000)) -> Request:
        raw = [(k.lower().encode(), v.encode()) for k, v in headers.items()]
        return Request({"type": "http", "headers": raw, "client": client})

    assert (
        client_address(request({"X-Real-IP": "203.0.113.7", "X-Forwarded-For": "198.51.100.9"}))
        == "203.0.113.7"
    )
    assert client_address(request({"X-Forwarded-For": "198.51.100.9, 10.0.0.1"})) == "198.51.100.9"
    assert client_address(request({})) == "192.0.2.1"
    assert client_address(request({}, client=None)) == "unknown"
