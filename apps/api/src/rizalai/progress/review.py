"""GET /review/due and POST /review/answer (SPEC.md 6.6).

Only an exercise that is due for this learner can be answered; anything else
is a 409, so answers cannot be farmed (plan 014 D). session_answered counts
the review answers of the last 30 minutes.
"""

import uuid
from datetime import UTC, datetime, timedelta
from typing import Annotated, Any

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from rizalai.auth.deps import CurrentUser
from rizalai.contracts.lesson import ExerciseOut
from rizalai.db.models import Exercise, ExerciseAttempt, Lesson, ReviewQueue
from rizalai.db.session import get_session
from rizalai.lessons.service import get_published_exercise, playable_filter, to_exercise_out
from rizalai.progress.rules import MAX_HEARTS, grade_response
from rizalai.srs.scheduler import record_review

router = APIRouter(prefix="/review", tags=["review"])
Session = Annotated[AsyncSession, Depends(get_session)]

SESSION_WINDOW = timedelta(minutes=30)
DUE_LIMIT = 10


class ReviewItemOut(BaseModel):
    exercise: ExerciseOut
    due_at: datetime
    state: str
    reps: int


class ReviewDueOut(BaseModel):
    items: list[ReviewItemOut]


class ReviewAnswerIn(BaseModel):
    exercise_id: uuid.UUID
    response: dict[str, Any]
    duration_ms: int = 0


class ReviewAnswerOut(BaseModel):
    correct: bool
    hearts: int
    session_answered: int
    next_due_at: datetime
    state: str


@router.get("/due", response_model=ReviewDueOut)
async def due(user: CurrentUser, session: Session) -> ReviewDueOut:
    now = datetime.now(UTC)
    rows = await session.execute(
        select(ReviewQueue, Exercise)
        .join(Exercise, Exercise.id == ReviewQueue.exercise_id)
        .join(Lesson, Lesson.id == Exercise.lesson_id)
        .where(
            ReviewQueue.user_id == user.id,
            ReviewQueue.due_at <= now,
            Lesson.published.is_(True),
            playable_filter(),
        )
        .order_by(ReviewQueue.due_at)
        .limit(DUE_LIMIT)
    )
    items = [
        ReviewItemOut(
            exercise=to_exercise_out(exercise), due_at=item.due_at, state=item.state, reps=item.reps
        )
        for item, exercise in rows
    ]
    return ReviewDueOut(items=items)


@router.post("/answer", response_model=ReviewAnswerOut)
async def answer(body: ReviewAnswerIn, user: CurrentUser, session: Session) -> ReviewAnswerOut:
    exercise = await get_published_exercise(session, body.exercise_id)
    now = datetime.now(UTC)
    due_id = await session.scalar(
        select(ReviewQueue.id).where(
            ReviewQueue.user_id == user.id,
            ReviewQueue.exercise_id == exercise.id,
            ReviewQueue.due_at <= now,
        )
    )
    if due_id is None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="exercise is not due for review")
    correct = grade_response(exercise.type, exercise.answer, body.response)
    item = await record_review(session, user.id, exercise.id, correct, now)
    session.add(
        ExerciseAttempt(
            user_id=user.id,
            exercise_id=exercise.id,
            lesson_id=exercise.lesson_id,
            correct=correct,
            response=body.response,
            duration_ms=body.duration_ms,
            kind="review",
            created_at=now,
        )
    )
    await session.flush()
    answered = await session.scalar(
        select(func.count())
        .select_from(ExerciseAttempt)
        .where(
            ExerciseAttempt.user_id == user.id,
            ExerciseAttempt.kind == "review",
            ExerciseAttempt.created_at > now - SESSION_WINDOW,
        )
    )
    session_answered = int(answered or 0)
    await session.commit()
    return ReviewAnswerOut(
        correct=correct,
        hearts=MAX_HEARTS,
        session_answered=session_answered,
        next_due_at=item.due_at,
        state=item.state,
    )
