"""talk usage

Plan 033: the chat's limits need counts. One small table: how many messages
a learner, a network address and the whole app had in a day, and what a
month's answers cost. No message is stored, here or anywhere. New and
unread by the API that ran before, so that API keeps working.

Revision ID: b4e6d2a81f37
Revises: 9d3f0a71c5e2
Create Date: 2026-12-30

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "b4e6d2a81f37"
down_revision: str | Sequence[str] | None = "9d3f0a71c5e2"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "talk_usage",
        sa.Column("period", sa.Date(), nullable=False),
        sa.Column("scope", sa.String(length=8), nullable=False),
        sa.Column("key", sa.String(length=64), nullable=False),
        sa.Column("amount", sa.BigInteger(), nullable=False),
        sa.PrimaryKeyConstraint("period", "scope", "key"),
    )


def downgrade() -> None:
    op.drop_table("talk_usage")
