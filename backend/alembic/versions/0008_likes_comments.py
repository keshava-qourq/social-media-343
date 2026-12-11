"""Add likes and comments tables (US-013: AC-030 feed like/comment counts).

Revision ID: 0008
Revises: 0007
"""

import sqlalchemy as sa
from alembic import op

revision: str = "0008"
down_revision: str | None = "0007"
branch_labels: str | None = None
depends_on: str | None = None


def upgrade() -> None:
    op.create_table(
        "likes",
        sa.Column("id", sa.String(36), primary_key=True, nullable=False),
        sa.Column("photo_id", sa.String(36), sa.ForeignKey("photos.id"), nullable=False),
        sa.Column("user_id", sa.String(36), sa.ForeignKey("users.id"), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
    )

    op.create_table(
        "comments",
        sa.Column("id", sa.String(36), primary_key=True, nullable=False),
        sa.Column("photo_id", sa.String(36), sa.ForeignKey("photos.id"), nullable=False),
        sa.Column("user_id", sa.String(36), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("body", sa.String(2200), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
    )


def downgrade() -> None:
    op.drop_table("comments")
    op.drop_table("likes")
