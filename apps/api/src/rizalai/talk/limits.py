"""The chat's limits (SPEC.md 4.2, plan 033): how much one learner, one
network address and the whole app may ask in a day, and what a month may
cost. At a limit no model is called and the chat says it is resting.

Only counts are kept (TalkUsage). A network address is kept as a keyed
hash, so the table holds nothing that names a visitor's connection. Days
and months are Manila's, where the readers are.
"""

import hashlib
import hmac
from dataclasses import dataclass
from datetime import date, datetime
from typing import Literal
from zoneinfo import ZoneInfo

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from rizalai.db.models import TalkUsage

MANILA = ZoneInfo("Asia/Manila")
ALL = "all"
MICRO = 1_000_000

Opens = Literal["tomorrow", "next_month"]


@dataclass(frozen=True)
class Limits:
    per_learner: int
    per_address: int
    app: int
    monthly_budget_usd: float


def day_of(now: datetime) -> date:
    return now.astimezone(MANILA).date()


def month_of(now: datetime) -> date:
    return day_of(now).replace(day=1)


def address_key(secret: str, address: str) -> str:
    return hmac.new(secret.encode(), address.encode(), hashlib.sha256).hexdigest()[:32]


async def spent(session: AsyncSession, period: date, scope: str, key: str) -> int:
    stmt = select(TalkUsage.amount).where(
        TalkUsage.period == period, TalkUsage.scope == scope, TalkUsage.key == key
    )
    return int(await session.scalar(stmt) or 0)


async def add(session: AsyncSession, period: date, scope: str, key: str, amount: int = 1) -> int:
    """Add to a count in one statement, so two requests at once both count."""
    stmt = (
        insert(TalkUsage)
        .values(period=period, scope=scope, key=key, amount=amount)
        .on_conflict_do_update(
            index_elements=["period", "scope", "key"], set_={"amount": TalkUsage.amount + amount}
        )
        .returning(TalkUsage.amount)
    )
    return int((await session.execute(stmt)).scalar_one())


async def resting(
    session: AsyncSession, limits: Limits, user_key: str, addr_key: str, now: datetime
) -> Opens | None:
    """Reads only. The month's budget is asked first: a reader told "tomorrow"
    should not be told "next month" the day after."""
    if await spent(session, month_of(now), "spend", ALL) >= round(limits.monthly_budget_usd * MICRO):
        return "next_month"
    day = day_of(now)
    for scope, key, limit in (
        ("user", user_key, limits.per_learner),
        ("addr", addr_key, limits.per_address),
        ("app", ALL, limits.app),
    ):
        if await spent(session, day, scope, key) >= limit:
            return "tomorrow"
    return None


async def count_message(
    session: AsyncSession, limits: Limits, user_key: str, addr_key: str, now: datetime
) -> Opens | None:
    """Count one message for the learner, the address and the app, just
    before the model is called. Returns "tomorrow" if a count went over, as
    it can when two requests arrive at once."""
    day = day_of(now)
    over = False
    for scope, key, limit in (
        ("user", user_key, limits.per_learner),
        ("addr", addr_key, limits.per_address),
        ("app", ALL, limits.app),
    ):
        over = await add(session, day, scope, key) > limit or over
    return "tomorrow" if over else None


async def add_cost(session: AsyncSession, now: datetime, usd: float) -> None:
    await add(session, month_of(now), "spend", ALL, max(0, round(usd * MICRO)))
