"""Behaviors for the pure progress rules (SPEC.md 6.5):
- streak increments when the last activity was yesterday in the learner's
  timezone, stays when it was today, resets to 1 when older or never
- the local date is computed in the learner's IANA timezone
"""

from datetime import UTC, date, datetime, timedelta

import pytest

from rizalai.progress.rules import local_today, next_streak

TODAY = date(2026, 9, 17)


@pytest.mark.parametrize(
    ("current", "last", "expected"),
    [
        (0, None, 1),
        (3, TODAY - timedelta(days=1), 4),
        (3, TODAY, 3),
        (3, TODAY - timedelta(days=2), 1),
        (7, TODAY - timedelta(days=30), 1),
    ],
)
def test_next_streak(current, last, expected):
    assert next_streak(current, last, TODAY) == expected


def test_local_today_uses_learner_timezone():
    # 23:30 UTC on the 16th is already the 17th in Manila (UTC+8).
    now = datetime(2026, 9, 16, 23, 30, tzinfo=UTC)
    assert local_today("Asia/Manila", now) == date(2026, 9, 17)
    assert local_today("UTC", now) == date(2026, 9, 16)
    assert local_today("Not/AZone", now) == date(2026, 9, 16)  # falls back to UTC
