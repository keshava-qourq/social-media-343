"""Add caption to photos (US-009: AC-020, AC-021, AC-022).

Revision ID: 0007
Revises: 0006
"""

import sqlalchemy as sa
from alembic import op

revision: str = "0007"
down_revision: str | None = "0006"
branch_labels: str | None = None
depends_on: str | None = None


def upgrade() -> None:
    op.add_column(
        "photos",
        sa.Column("caption", sa.String(2200), nullable=False, server_default=""),
    )
    op.alter_column("photos", "caption", server_default=None)


def downgrade() -> None:
    op.drop_column("photos", "caption")
