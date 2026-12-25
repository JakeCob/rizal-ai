"""tagalog titles

Plan 014 F: an optional Tagalog title on units and lessons, for the Tagalog
interface. Additive and nullable, so the API that ran before keeps working;
the titles arrive with the next bootstrap.

Revision ID: 7c1e5a90b2d4
Revises: 863927f6ead6
Create Date: 2026-12-24

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "7c1e5a90b2d4"
down_revision: str | Sequence[str] | None = "863927f6ead6"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("units", sa.Column("title_tl", sa.String(length=160), nullable=True))
    op.add_column("lessons", sa.Column("title_tl", sa.String(length=160), nullable=True))


def downgrade() -> None:
    op.drop_column("lessons", "title_tl")
    op.drop_column("units", "title_tl")
