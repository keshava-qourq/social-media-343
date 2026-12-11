"""SQLAlchemy models: one class per entity in the approved data model."""

from datetime import UTC, datetime

from sqlalchemy import Boolean, DateTime, ForeignKey, String, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


def _now() -> datetime:
    """The current instant, read fresh for each row.

    Not `func.now()`: inside one PostgreSQL transaction, `now()` is frozen to the
    transaction's start, so two photos inserted in the same test transaction (each
    wrapped in a savepoint, never its own transaction - see tests/conftest.py) would
    otherwise get the identical `created_at`, and "newest first" (AC-030) would have
    nothing but an unrelated id to break the tie.
    """
    return datetime.now(UTC)


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, nullable=False)
    email: Mapped[str] = mapped_column(String(255), nullable=False, unique=True)
    username: Mapped[str] = mapped_column(String(50), nullable=False, unique=True)
    name: Mapped[str | None] = mapped_column(String(100), nullable=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(String(50), nullable=False)
    age_confirmed: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    email_verified: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    is_banned: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    is_deleted: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    bio: Mapped[str | None] = mapped_column(String(500), nullable=True)
    avatar_url: Mapped[str | None] = mapped_column(String(1000), nullable=True)


class UserSession(Base):
    """An opaque session token: issued at login (AC-006), ended at logout (AC-008), or
    left to expire on its own (NFR-002). Named `UserSession`, not `Session`, so it never
    shadows `sqlalchemy.orm.Session` in the modules that use both."""

    __tablename__ = "sessions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, nullable=False)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id"), nullable=False)
    token: Mapped[str] = mapped_column(String(255), nullable=False, unique=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class Photo(Base):
    """One uploaded photo on a user's profile grid (AC-016, AC-017).

    Only a photo whose `status` is "ready" is shown in the public grid (GET
    /users/{username}/photos): a row with another status (for example still
    processing, or removed) is kept but hidden from visitors.
    """

    __tablename__ = "photos"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, nullable=False)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id"), nullable=False)
    thumbnail_url: Mapped[str | None] = mapped_column(String(1000), nullable=True)
    display_url: Mapped[str | None] = mapped_column(String(1000), nullable=True)
    caption: Mapped[str] = mapped_column(String(2200), nullable=False, default="")
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="ready")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), default=_now, nullable=False
    )


class Follow(Base):
    """One user following another: counted for the follower/following counts of
    GET /users/{username} (AC-016)."""

    __tablename__ = "follows"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, nullable=False)
    follower_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id"), nullable=False)
    followed_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )


class Like(Base):
    """One user's like on a photo (counted for the `like_count` of a home feed entry,
    AC-030). Liking is idempotent elsewhere; this table only ever holds one row per
    (user, photo) pair."""

    __tablename__ = "likes"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, nullable=False)
    photo_id: Mapped[str] = mapped_column(String(36), ForeignKey("photos.id"), nullable=False)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )


class Comment(Base):
    """One user's comment on a photo (counted for the `comment_count` of a home feed
    entry, AC-030)."""

    __tablename__ = "comments"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, nullable=False)
    photo_id: Mapped[str] = mapped_column(String(36), ForeignKey("photos.id"), nullable=False)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id"), nullable=False)
    body: Mapped[str] = mapped_column(String(2200), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )


class Notification(Base):
    """One in-app notification for a user describing another user's action (AC-044):
    that they followed, liked a photo of, or commented on a photo of the recipient.
    Delivered in-app only (AC-046): no email is ever sent for this table's rows."""

    __tablename__ = "notifications"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, nullable=False)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id"), nullable=False)
    type: Mapped[str] = mapped_column(String(20), nullable=False)
    actor_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id"), nullable=False)
    photo_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("photos.id"), nullable=True)
    is_read: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), default=_now, nullable=False
    )


class Report(Base):
    """One user's report of a photo or comment they find objectionable (AC-047),
    queued for admin review. `target_type` is `"photo"` or `"comment"`; `target_id`
    names the row of that table. The unique constraint on (reporter_id, target_type,
    target_id) is what lets a second report of the same item by the same user be
    detected and rejected as a duplicate (AC-048) instead of creating a second row."""

    __tablename__ = "reports"
    __table_args__ = (
        UniqueConstraint(
            "reporter_id", "target_type", "target_id", name="uq_reports_reporter_target"
        ),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, nullable=False)
    reporter_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id"), nullable=False)
    target_type: Mapped[str] = mapped_column(String(20), nullable=False)
    target_id: Mapped[str] = mapped_column(String(36), nullable=False)
    reason: Mapped[str | None] = mapped_column(String(2200), nullable=True)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="open")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), default=_now, nullable=False
    )


class EmailToken(Base):
    """A single-use token mailed to a user, for example to verify their email."""

    __tablename__ = "email_tokens"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, nullable=False)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id"), nullable=False)
    token: Mapped[str] = mapped_column(String(255), nullable=False, unique=True)
    purpose: Mapped[str] = mapped_column(String(50), nullable=False, default="email_verification")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    consumed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
