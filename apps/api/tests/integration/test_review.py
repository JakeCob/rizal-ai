"""Behaviors for the review queue (SPEC.md 6.6):
- GET /review/due returns up to 10 due items with their exercises, oldest
  due first, scoped to the user
- POST /review/answer reschedules through FSRS and reports the new state
- an exercise that is not due for this learner is refused with 409
"""

from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest
from sqlalchemy import func, select

from rizalai.content.loader import lesson_id
from rizalai.content.seed import seed_content
from rizalai.db.models import Exercise, ExerciseAttempt, ReviewQueue
from rizalai.srs.scheduler import record_review
from tests.helpers import mint_token

pytestmark = pytest.mark.anyio

CONTENT_DIR = Path(__file__).resolve().parents[1] / "fixtures" / "content"
LESSON = lesson_id("scaffold-placeholder")


async def _queue_all(db, uid, due_offset: timedelta, audio: bool = True):
    await seed_content(db, CONTENT_DIR)
    rows = (await db.scalars(select(Exercise).where(Exercise.lesson_id == LESSON))).all()
    for row in rows:
        if audio and row.type == "listen_tap":
            row.payload = {**row.payload, "audio_url": "https://cdn.test/audio/ex3.mp3"}
    now = datetime.now(UTC)
    for row in rows:
        item = await record_review(db, uid, row.id, correct=True, now=now)
        item.due_at = now + due_offset
    await db.commit()
    return rows


async def test_due_lists_only_due_items_for_this_user(client, db):
    uid, token = mint_token()
    await client.get("/me", headers={"Authorization": f"Bearer {token}"})
    rows = await _queue_all(db, uid, timedelta(minutes=-1))
    other_uid, other_token = mint_token()
    await client.get("/me", headers={"Authorization": f"Bearer {other_token}"})

    response = await client.get("/review/due", headers={"Authorization": f"Bearer {token}"})
    assert response.status_code == 200, response.text
    items = response.json()["items"]
    assert len(items) == len(rows) == 6
    assert {i["exercise"]["exercise"]["type"] for i in items} <= {
        "sentence_assembly",
        "translate_line",
        "listen_tap",
        "comprehension_mc",
    }
    assert all(i["state"] == "learning" for i in items)

    none_due = await client.get("/review/due", headers={"Authorization": f"Bearer {other_token}"})
    assert none_due.json()["items"] == []


async def test_due_leaves_out_a_listen_tap_with_no_audio(client, db):
    """Plan 014 C: rows queued before the skip existed must not come back silent."""
    uid, token = mint_token()
    await client.get("/me", headers={"Authorization": f"Bearer {token}"})
    await _queue_all(db, uid, timedelta(minutes=-1), audio=False)
    items = (await client.get("/review/due", headers={"Authorization": f"Bearer {token}"})).json()["items"]
    assert len(items) == 5
    assert "listen_tap" not in {i["exercise"]["exercise"]["type"] for i in items}


async def test_future_items_are_not_due(client, db):
    uid, token = mint_token()
    await client.get("/me", headers={"Authorization": f"Bearer {token}"})
    await _queue_all(db, uid, timedelta(days=1))
    response = await client.get("/review/due", headers={"Authorization": f"Bearer {token}"})
    assert response.json()["items"] == []


def _right(row: Exercise) -> dict:
    if row.type == "comprehension_mc":
        return {"optionIndex": row.answer["correct_index"]}
    return {"tokens": list(row.answer["answer_tokens"])}


async def test_answer_reschedules_and_counts_the_session(client, db):
    uid, token = mint_token()
    headers = {"Authorization": f"Bearer {token}"}
    await client.get("/me", headers=headers)
    rows = await _queue_all(db, uid, timedelta(minutes=-1))
    for n, row in enumerate(rows, start=1):
        response = await client.post(
            "/review/answer", headers=headers, json={"exercise_id": str(row.id), "response": _right(row)}
        )
        assert response.status_code == 200, response.text
        assert response.json()["correct"] is True
        assert response.json()["session_answered"] == n

    item = await db.scalar(
        select(ReviewQueue).where(ReviewQueue.user_id == uid, ReviewQueue.exercise_id == rows[0].id)
    )
    await db.refresh(item)
    assert item.reps >= 2
    assert item.due_at > datetime.now(UTC)


async def test_answer_refuses_an_exercise_that_is_not_due(client, db):
    """Closes tech debt 21: only the learner's own due items can be answered."""
    uid, token = mint_token()
    headers = {"Authorization": f"Bearer {token}"}
    await client.get("/me", headers=headers)
    rows = await _queue_all(db, uid, timedelta(minutes=-1))

    async def post(row, head):
        return await client.post(
            "/review/answer", headers=head, json={"exercise_id": str(row.id), "response": _right(row)}
        )

    assert (await post(rows[0], headers)).status_code == 200
    assert (await post(rows[0], headers)).status_code == 409  # just answered, now due later

    _, stranger = mint_token()
    refused = await post(rows[1], {"Authorization": f"Bearer {stranger}"})
    assert refused.status_code == 409  # never queued for this learner
    saved = await db.scalar(
        select(func.count()).select_from(ExerciseAttempt).where(ExerciseAttempt.kind == "review")
    )
    assert saved == 1  # a refused answer leaves no trace


async def test_answer_accepts_a_listed_alternate_order(client, db):
    uid, token = mint_token()
    await client.get("/me", headers={"Authorization": f"Bearer {token}"})
    rows = await _queue_all(db, uid, timedelta(minutes=-1))
    ex5 = next(row for row in rows if row.payload["key"] == "ex5")
    response = await client.post(
        "/review/answer",
        headers={"Authorization": f"Bearer {token}"},
        json={"exercise_id": str(ex5.id), "response": {"tokens": ["isang", "binata", "ang", "Dumating"]}},
    )
    assert response.status_code == 200, response.text
    assert response.json()["correct"] is True


async def test_answer_unknown_exercise_is_404(client, db):
    _, token = mint_token()
    response = await client.post(
        "/review/answer",
        headers={"Authorization": f"Bearer {token}"},
        json={"exercise_id": "00000000-0000-4000-8000-000000000000", "response": {"tokens": ["x"]}},
    )
    assert response.status_code == 404
