"""Pure progress rules (DECISIONS.md D17, D34). No database, no clock: the
caller passes `now`, which keeps these testable and the endpoints thin."""

from datetime import date, datetime, timedelta
from typing import Any
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

# Hearts are gone (D42). Responses still carry the field, always full, because a
# phone with a cached older web app reads it and would lock the learner out at
# zero. Drop it together with the columns in a later migration.
MAX_HEARTS = 5


def next_streak(current: int, last_activity: date | None, today: date) -> int:
    if last_activity is None:
        return 1
    if last_activity == today:
        return current
    if last_activity == today - timedelta(days=1):
        return current + 1
    return 1


def local_today(tz_name: str, now: datetime) -> date:
    try:
        zone = ZoneInfo(tz_name)
    except (ZoneInfoNotFoundError, ValueError):
        zone = ZoneInfo("UTC")
    return now.astimezone(zone).date()


def is_valid_timezone(tz_name: str) -> bool:
    try:
        ZoneInfo(tz_name)
    except (ZoneInfoNotFoundError, ValueError):
        return False
    return True


def _token_list(value: Any) -> list[str] | None:
    if isinstance(value, list) and all(isinstance(t, str) for t in value):
        return [t.lower() for t in value]
    return None


def grade_response(exercise_type: str, answer: dict[str, Any], response: dict[str, Any]) -> bool:
    """Server-side grading, the mirror of lib/runner/grade.ts on the web
    (DECISIONS.md D34). A token answer is correct when the tapped tokens equal
    answer_tokens or any accepted order, compared after lowercasing every
    token. Rows seeded before accepted_orders existed grade on answer_tokens
    alone. Empty or malformed candidates are skipped and malformed taps grade
    wrong, never raising. comprehension_mc compares an int option index (a
    bool is not an index), matching the web's strict equality."""
    if exercise_type == "comprehension_mc":
        index = response.get("optionIndex")
        is_int = isinstance(index, int) and not isinstance(index, bool)
        return is_int and index == answer.get("correct_index")
    tokens = _token_list(response.get("tokens"))
    if tokens is None:
        return False
    orders = answer.get("accepted_orders")
    candidates = [answer.get("answer_tokens"), *(orders if isinstance(orders, list) else [])]
    return any(tokens == expected for expected in map(_token_list, candidates) if expected)
