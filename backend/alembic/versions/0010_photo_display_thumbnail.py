"""Add photos.display_url (US-010: AC-023, AC-024 - the display-sized version
generated and stored alongside the existing thumbnail).

Revision ID: 0010
Revises: 0009
"""

import sqlalchemy as sa
from alembic import op

revision: str = "0010"
down_revision: str | None = "0009"
branch_labels: str | None = None
depends_on: str | None = None


def upgrade() -> None:
    op.add_column("photos", sa.Column("display_url", sa.String(1000), nullable=True))


def downgrade() -> None:
    op.drop_column("photos", "display_url")
