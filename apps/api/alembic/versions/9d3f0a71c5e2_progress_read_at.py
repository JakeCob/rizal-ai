"""progress read_at

Plan 019: the quiz is optional. Reading a chapter's story to its end marks
the chapter done; read_at records when. Additive and nullable, so the API that
ran before keeps working, and every row that has a completed quiz stays done.

Revision ID: 9d3f0a71c5e2
Revises: 7c1e5a90b2d4
Create Date: 2026-12-28

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "9d3f0a71c5e2"
down_revision: str | Sequence[str] | None = "7c1e5a90b2d4"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("user_progress", sa.Column("read_at", sa.DateTime(timezone=True), nullable=True))


def downgrade() -> None:
    op.drop_column("user_progress", "read_at")
