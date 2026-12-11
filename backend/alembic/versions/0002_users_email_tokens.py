"""Add username and age-attestation to users, unique email/username, and email_tokens.

Revision ID: 0002
Revises: 0001
"""

import sqlalchemy as sa
from alembic import op

revision: str = "0002"
down_revision: str | None = "0001"
branch_labels: str | None = None
depends_on: str | None = None


def upgrade() -> None:
    op.add_column("users", sa.Column("username", sa.String(50), nullable=True))
    op.add_column(
        "users",
        sa.Column("age_confirmed", sa.Boolean(), nullable=False, server_default=sa.true()),
    )
    # Backfill any row made before this migration (the scaffold's seeded users) with a
    # username that is guaranteed unique: the row's own primary key.
    op.execute("UPDATE users SET username = id WHERE username IS NULL")
    op.alter_column("users", "username", existing_type=sa.String(50), nullable=False)
    op.alter_column("users", "age_confirmed", server_default=None)
    op.create_unique_constraint("uq_users_username", "users", ["username"])
    op.create_unique_constraint("uq_users_email", "users", ["email"])

    op.create_table(
        "email_tokens",
        sa.Column("id", sa.String(36), primary_key=True, nullable=False),
        sa.Column("user_id", sa.String(36), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("token", sa.String(255), nullable=False, unique=True),
        sa.Column(
            "purpose",
            sa.String(50),
            nullable=False,
            server_default="email_verification",
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
    )


def downgrade() -> None:
    op.drop_table("email_tokens")
    op.drop_constraint("uq_users_email", "users", type_="unique")
    op.drop_constraint("uq_users_username", "users", type_="unique")
    op.drop_column("users", "age_confirmed")
    op.drop_column("users", "username")
