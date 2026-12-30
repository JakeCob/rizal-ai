"""POST /talk: one question to Piso (plan 033)."""

from functools import lru_cache
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from rizalai.auth.deps import CurrentUser
from rizalai.config import Settings, get_settings
from rizalai.contracts.talk import TalkIn, TalkOut
from rizalai.corpus.embeddings import embedder_from_settings
from rizalai.db.session import get_session
from rizalai.generation.llm import build_llm_client
from rizalai.talk.limits import Limits
from rizalai.talk.service import TalkDeps, TalkUnavailableError, answer

router = APIRouter(tags=["talk"])

__all__ = ["TalkDeps", "build_talk_deps", "get_talk_deps", "router"]


def build_talk_deps(settings: Settings) -> TalkDeps:
    """The clients are made only when the chat is on, so an API with the
    chat off needs no key for it."""
    limits = Limits(
        per_learner=settings.talk_daily_per_learner,
        per_address=settings.talk_daily_per_address,
        app=settings.talk_daily_app,
        monthly_budget_usd=settings.talk_monthly_budget_usd,
    )
    return TalkDeps(
        enabled=settings.talk_enabled,
        embedder=embedder_from_settings(settings) if settings.talk_enabled else None,
        llm=(
            build_llm_client(
                settings,
                model=settings.talk_model or None,
                max_tokens=settings.talk_max_answer_tokens,
                reasoning_effort=settings.talk_reasoning_effort.strip() or None,
                provider=settings.talk_llm_provider,
            )
            if settings.talk_enabled
            else None
        ),
        limits=limits,
        address_secret=settings.session_jwt_secret,
        cost_fallback_usd=settings.talk_cost_fallback_usd,
    )


@lru_cache
def _cached_deps() -> TalkDeps:
    return build_talk_deps(get_settings())


def get_talk_deps() -> TalkDeps:
    """FastAPI dependency. Overridden in tests with fakes."""
    return _cached_deps()


def client_address(request: Request) -> str:
    """The visitor's network address, for the per-address limit. Railway's
    edge sets X-Real-IP; X-Forwarded-For's first entry is the fallback, and
    the socket's peer after that. A visitor who forges these headers gets
    past the per-address limit only: the app's daily limit and the month's
    budget do not look at who is asking."""
    real = request.headers.get("x-real-ip", "").strip()
    if real:
        return real
    forwarded = request.headers.get("x-forwarded-for", "").split(",")[0].strip()
    if forwarded:
        return forwarded
    return request.client.host if request.client else "unknown"


@router.post("/talk", response_model=TalkOut)
async def talk(
    ask: TalkIn,
    request: Request,
    user: CurrentUser,
    session: Annotated[AsyncSession, Depends(get_session)],
    deps: Annotated[TalkDeps, Depends(get_talk_deps)],
) -> TalkOut:
    if not deps.enabled:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="the chat is not open")
    try:
        return await answer(session, user_id=user.id, address=client_address(request), ask=ask, deps=deps)
    except TalkUnavailableError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="no answer") from exc
