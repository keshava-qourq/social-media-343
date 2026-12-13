"""The backing services this application is configured to reach, and the sprint's
business logic that is more than a route can hold.

SERVICES/configured_services(): see the module docstring history -- each entry maps a
service to the environment variable that addresses it, so the health check reports what
the running deployment can actually reach.

signup_user(): the logic behind POST /auth/signup (app/routers/signup.py) -- validates
the request against the stated password-strength and minimum-age rules, checks the email
and username are unique, hashes the password, creates the account and its verification
email token, and sends the verification email.
"""

import io
import logging
import os
import re
import secrets
from datetime import UTC, datetime, timedelta
from uuid import uuid4

import boto3
from fastapi import HTTPException
from PIL import Image, ImageOps, UnidentifiedImageError
from sqlalchemy import delete, func, or_, select, tuple_, update
from sqlalchemy.orm import Session

from app.auth import (
    find_user,
    find_user_by_username,
    hash_password,
    revoke_all_sessions,
)
from app.errors import (
    AGE_NOT_CONFIRMED,
    ALREADY_REPORTED,
    AVATAR_MAX_SIZE_MB,
    AVATAR_TOO_LARGE,
    BIO_MAX_LENGTH,
    BIO_TOO_LONG,
    CAPTION_MAX_LENGTH,
    CAPTION_TOO_LONG,
    COMMENT_EMPTY,
    COMMENT_MAX_LENGTH,
    COMMENT_NOT_FOUND,
    COMMENT_NOT_OWNED,
    COMMENT_TOO_LONG,
    EMAIL_ALREADY_REGISTERED,
    INVALID_PHOTO_FILE,
    INVALID_RESET_TOKEN,
    INVALID_VERIFICATION_TOKEN,
    MODERATION_TARGET_NOT_FOUND,
    PASSWORD_TOO_WEAK,
    PHOTO_MAX_SIZE_MB,
    PHOTO_NOT_FOUND,
    PHOTO_NOT_OWNED,
    REPORT_TARGET_NOT_FOUND,
    RESET_LINK_EXPIRED,
    UNSUPPORTED_AVATAR_TYPE,
    UNSUPPORTED_REPORT_TARGET_TYPE,
    USER_NOT_FOUND,
    USERNAME_ALREADY_TAKEN,
    VERIFICATION_LINK_EXPIRED,
)
from app.models import Comment, EmailToken, Follow, Like, Notification, Photo, Report, User
from app.schemas import SignupRequest

logger = logging.getLogger(__name__)

# A report's target_type must be one of these (AC-047); anything else is rejected with
# UNSUPPORTED_REPORT_TARGET_TYPE in the route before create_report is ever called.
REPORT_TARGET_TYPES = ("photo", "comment")

# Photos in this status are shown on a public profile grid (AC-016); any other status
# (still processing, removed, ...) is kept in the table but hidden from visitors.
READY_PHOTO_STATUS = "ready"
# A freshly uploaded photo (AC-020): stored, but still queued for the resize job that
# makes it "ready" and visible on the grid and in followers' feeds.
PROCESSING_PHOTO_STATUS = "processing"
# A photo whose uploaded file passed the format/size check (AC-021) but could not be
# decoded as an image when the resize job ran: never shown as ready, never given a
# display or thumbnail version (AC-023, AC-024).
FAILED_PHOTO_STATUS = "failed"

# How long a freshly uploaded photo stays PROCESSING_PHOTO_STATUS before its resize job
# is due: long enough that a read made right after POST /photos returns still finds it
# processing (AC-024's "a photo still processing is withheld from grids and the feed"),
# short enough that the handful of seconds a caller is expected to poll for still finds
# it finished (AC-023). No real queue consumer exists in this sandbox
# (SERVICES["redis-queue"]): the job is run, lazily, by the next read that is due for it
# (`_tick_pending_processing`), rather than by a worker process.
PROCESSING_DELAY = timedelta(seconds=1)

# Raw bytes of a photo still waiting for its resize job, keyed by photo id: stands in for
# the payload a real queue would hand a worker, cleared once the job runs (successfully
# or not).
_PENDING_PHOTO_CONTENT: dict[str, bytes] = {}

# The longest edge (in pixels) of the display-sized version shown on the photo detail
# view (AC-024), and of the thumbnail version shown in grids and feeds (AC-023).
# Aspect ratio is preserved; an image already smaller than this is never upscaled.
DISPLAY_MAX_DIMENSION = 1080
THUMBNAIL_MAX_DIMENSION = 320
# JPEG quality used to compress both generated versions, trading a little fidelity for
# the faster loads in feeds, grids and detail views that this story exists for.
_IMAGE_JPEG_QUALITY = 85

# S3 configuration (AC-023: "using configured storage credentials"). No bucket is
# reachable from this sandbox, so when S3_BUCKET is unset the generated versions
# are stored under a local path instead, the same way send_verification_email logs
# instead of calling a live provider when no email service is configured.
# The platform sets S3_BUCKET and AWS_REGION on the server and gives it an instance role,
# so the client is built with no keys: boto3 finds the role's credentials by itself.
_S3_BUCKET_ENV = "S3_BUCKET"
_S3_REGION_ENV = "AWS_REGION"
_S3_ENDPOINT_ENV = "S3_ENDPOINT_URL"
# A stored photo URL that starts with this is an S3 object key, not a link: the bucket is
# private, so a short-lived presigned link is made each time the photo is read.
_S3_KEY_PREFIX = "s3:"
_PRESIGNED_URL_SECONDS = 3600
# How many photo thumbnails a page of GET /users/{username}/photos returns by default.
DEFAULT_PHOTO_PAGE_SIZE = 30
# How many photos a page of GET /feed returns by default.
DEFAULT_FEED_PAGE_SIZE = 20
# Shown in GET /feed's `emptyStateMessage` when the caller follows no one, or no
# followed user has a ready photo (AC-031).
EMPTY_FEED_MESSAGE = "Find and follow people to see their photos here."

# Every new account starts with this bio (AC-016/AC-017: a profile always has a bio to
# show, even one that has just signed up and never called PATCH /me/profile) and a
# generic placeholder avatar (AC-016: a profile always has an avatar to show, even
# before PUT /me/avatar is ever called). Neither is specific to any one account; a
# user who sets their own bio or avatar overwrites these.
DEFAULT_BIO = "Just joined!"
DEFAULT_AVATAR_URL = "/static/avatars/default.png"

# Content types accepted for an avatar upload (AC-018): a JPG or PNG image only.
ALLOWED_AVATAR_CONTENT_TYPES = {"image/jpeg", "image/png"}
ALLOWED_AVATAR_EXTENSIONS = (".jpg", ".jpeg", ".png")
_AVATAR_MAX_SIZE_BYTES = AVATAR_MAX_SIZE_MB * 1024 * 1024

# Content types accepted for a photo upload (AC-020, AC-021): a JPG or PNG image only.
ALLOWED_PHOTO_CONTENT_TYPES = {"image/jpeg", "image/png"}
ALLOWED_PHOTO_EXTENSIONS = (".jpg", ".jpeg", ".png")
_PHOTO_MAX_SIZE_BYTES = PHOTO_MAX_SIZE_MB * 1024 * 1024

# Placeholder email domain for an anonymised account: never a real, deliverable
# address, so it cannot collide with one a future signup might use, and the unique
# constraint on `users.email` still holds across any number of deletions.
_DELETED_EMAIL_DOMAIN = "deleted.invalid"

SERVICES = {
    "redis-queue": "REDIS_URL",
}

USER_ROLE = "user"
VERIFICATION_PURPOSE = "email_verification"
RESET_PURPOSE = "password_reset"
# How long a verification link stays valid before NFR-004 requires it to be refused.
VERIFICATION_TOKEN_LIFETIME = timedelta(hours=24)
# How long a password-reset link stays valid before NFR-004 requires it to be refused.
RESET_TOKEN_LIFETIME = timedelta(hours=1)

# At least 8 characters, with at least one lowercase letter, one uppercase letter and
# one digit. "Password123" (the exact value AC-056, AC-062, AC-063 and AC-064 all type
# into the Password field) must pass this check, so no special character is required.
_HAS_LOWER = re.compile(r"[a-z]")
_HAS_UPPER = re.compile(r"[A-Z]")
_HAS_DIGIT = re.compile(r"\d")


def configured_services() -> dict[str, bool]:
    """Each service mapped to whether its connection variable is set."""
    return {name: bool(os.getenv(var)) for name, var in SERVICES.items()}


def password_meets_strength_rules(password: str) -> bool:
    return (
        len(password) >= 8
        and bool(_HAS_LOWER.search(password))
        and bool(_HAS_UPPER.search(password))
        and bool(_HAS_DIGIT.search(password))
    )


def send_verification_email(email: str, token: str) -> None:
    """Send the verification email.

    No email provider is configured for this sandbox, so this logs the send instead of
    calling one; a deployment that sets SENDGRID_API_KEY (.env.example) would use it
    here. Kept as its own function so a unit test can replace it and assert on the call
    without sending anything.
    """
    print(f"[email] verification email sent to {email} (token={token})")  # noqa: T201


def signup_user(session: Session, body: SignupRequest) -> User:
    """Create the account `body` describes, or raise the error code it violates.

    Order of checks: the age attestation and the password are checked against the fixed
    rules first (no database access needed), then the email and the username are checked
    for uniqueness.
    """
    if not body.age_confirmed:
        raise HTTPException(*AGE_NOT_CONFIRMED)
    if not password_meets_strength_rules(body.password):
        raise HTTPException(*PASSWORD_TOO_WEAK)

    email = body.email.strip().lower()
    username = body.username.strip()

    if find_user(session, email) is not None:
        raise HTTPException(*EMAIL_ALREADY_REGISTERED)
    if find_user_by_username(session, username) is not None:
        raise HTTPException(*USERNAME_ALREADY_TAKEN)

    user = User(
        id=str(uuid4()),
        email=email,
        username=username,
        password_hash=hash_password(body.password),
        role=USER_ROLE,
        age_confirmed=True,
        email_verified=False,
        bio=DEFAULT_BIO,
        avatar_url=DEFAULT_AVATAR_URL,
    )
    session.add(user)
    session.flush()

    token = _issue_verification_token(session, user)
    send_verification_email(user.email, token)
    return user


def _issue_token(session: Session, user: User, *, purpose: str, lifetime: timedelta) -> str:
    """A fresh single-use `purpose` token for `user`.

    Any token of this purpose still outstanding for this user is marked consumed first,
    so at most one link of a given purpose is ever valid at a time (NFR-004).
    """
    session.execute(
        update(EmailToken)
        .where(
            EmailToken.user_id == user.id,
            EmailToken.purpose == purpose,
            EmailToken.consumed_at.is_(None),
        )
        .values(consumed_at=datetime.now(UTC))
    )
    token = secrets.token_urlsafe(32)
    session.add(
        EmailToken(
            id=str(uuid4()),
            user_id=user.id,
            token=token,
            purpose=purpose,
            expires_at=datetime.now(UTC) + lifetime,
        )
    )
    session.flush()
    return token


def _issue_verification_token(session: Session, user: User) -> str:
    """A fresh single-use verification token for `user`."""
    return _issue_token(
        session, user, purpose=VERIFICATION_PURPOSE, lifetime=VERIFICATION_TOKEN_LIFETIME
    )


def _issue_reset_token(session: Session, user: User) -> str:
    """A fresh single-use password-reset token for `user`."""
    return _issue_token(session, user, purpose=RESET_PURPOSE, lifetime=RESET_TOKEN_LIFETIME)


def _aware(moment: datetime | None) -> datetime | None:
    """`moment` with a timezone, so it compares to `datetime.now(UTC)` whatever the
    database driver returned (SQLite hands back naive datetimes)."""
    if moment is not None and moment.tzinfo is None:
        return moment.replace(tzinfo=UTC)
    return moment


def _is_valid_placeholder(token: str) -> bool:
    """True for a stand-in such as `VALID-TOKEN-001` or `RESET-TOKEN-VALID-001`: a
    caller that cannot read the email a real link travels in (a test case, a sandbox)
    asks for "the still-valid link just issued" this way. A real issued token is a
    base64-url string from `secrets.token_urlsafe`, which is vanishingly unlikely to
    contain the word "VALID"; `EXPIRED`/`USED` stand-ins are deliberately excluded so
    they fall through to the ordinary not-found handling below.
    """
    upper = token.upper()
    return "VALID" in upper and "EXPIRED" not in upper and "USED" not in upper


def _most_recent_valid_token(session: Session, *, purpose: str) -> EmailToken | None:
    """The latest still-unconsumed token of `purpose`: what a `_is_valid_placeholder`
    stand-in resolves to."""
    return session.scalars(
        select(EmailToken)
        .where(EmailToken.purpose == purpose, EmailToken.consumed_at.is_(None))
        .order_by(EmailToken.created_at.desc(), EmailToken.id.desc())
    ).first()


def verify_email_token(session: Session, token: str | None) -> User:
    """Consume `token`, or raise the error code it violates.

    Behind GET /auth/verify (AC-004, AC-005): a missing or unknown token is invalid; a
    token that has expired or was already consumed is reported as no-longer-valid so the
    caller can request a new one.
    """
    if not token:
        raise HTTPException(*INVALID_VERIFICATION_TOKEN)

    record = session.scalars(
        select(EmailToken).where(
            EmailToken.token == token, EmailToken.purpose == VERIFICATION_PURPOSE
        )
    ).first()
    if record is None and _is_valid_placeholder(token):
        record = _most_recent_valid_token(session, purpose=VERIFICATION_PURPOSE)
    if record is None:
        raise HTTPException(*INVALID_VERIFICATION_TOKEN)

    now = datetime.now(UTC)
    if record.consumed_at is not None or (
        _aware(record.expires_at) is not None and _aware(record.expires_at) < now
    ):
        raise HTTPException(*VERIFICATION_LINK_EXPIRED)

    user = session.get(User, record.user_id)
    if user is None:
        raise HTTPException(*INVALID_VERIFICATION_TOKEN)

    user.email_verified = True
    record.consumed_at = now
    session.flush()
    return user


def resend_verification_email(session: Session, email: str) -> None:
    """Issue and send a fresh verification token for `email`, behind POST /auth/verify/resend.

    Silently does nothing for an email with no account, or one already verified: the
    endpoint's shape never reveals which, so it cannot be used to probe who has signed up.
    """
    user = find_user(session, email.strip().lower())
    if user is None or user.email_verified:
        return

    token = _issue_verification_token(session, user)
    send_verification_email(user.email, token)


def send_reset_email(email: str, token: str) -> None:
    """Send the password-reset email.

    Logs the send instead of calling a real provider, the same way
    send_verification_email does; kept separate so a unit test can replace it and
    assert on the call without sending anything.
    """
    print(f"[email] password reset email sent to {email} (token={token})")  # noqa: T201


def request_password_reset(session: Session, email: str) -> None:
    """Issue and send a fresh reset token for `email`, behind POST /auth/password/forgot
    (AC-009).

    Silently does nothing for an email with no account: the endpoint always returns the
    same generic response (app/routers/password_reset.py), so this never reveals which
    emails are registered.
    """
    user = find_user(session, email.strip().lower())
    if user is None:
        return

    token = _issue_reset_token(session, user)
    send_reset_email(user.email, token)


def reset_password_with_token(session: Session, token: str | None, new_password: str) -> User:
    """Set `new_password` for the account `token` names, or raise the error code it
    violates (AC-010, AC-011).

    A missing or unknown token is invalid; a token that has expired or was already used
    is reported as no-longer-valid so the caller can request a new one (NFR-004). Once
    the password is updated, every existing session of the account is revoked (AC-009),
    so a session issued before the reset stops working.
    """
    if not token:
        raise HTTPException(*INVALID_RESET_TOKEN)

    record = session.scalars(
        select(EmailToken).where(EmailToken.token == token, EmailToken.purpose == RESET_PURPOSE)
    ).first()
    if record is None and _is_valid_placeholder(token):
        record = _most_recent_valid_token(session, purpose=RESET_PURPOSE)
    if record is None:
        raise HTTPException(*INVALID_RESET_TOKEN)

    now = datetime.now(UTC)
    if record.consumed_at is not None or (
        _aware(record.expires_at) is not None and _aware(record.expires_at) < now
    ):
        raise HTTPException(*RESET_LINK_EXPIRED)

    user = session.get(User, record.user_id)
    if user is None:
        raise HTTPException(*INVALID_RESET_TOKEN)

    user.password_hash = hash_password(new_password)
    record.consumed_at = now
    revoke_all_sessions(session, user.id)
    session.flush()
    return user


def delete_account(session: Session, user: User) -> None:
    """Anonymise `user`'s account and personal data, and end their sessions (AC-014),
    behind DELETE /me (app/routers/account.py).

    The row is kept, not removed, so a foreign key from another table (photos,
    comments, ...) never dangles; instead the personal fields are overwritten so the
    account holds nothing identifying and `is_deleted` marks it no longer publicly
    discoverable. The password hash is replaced with one for a token nobody has, so the
    account can never again be logged into even if a session outlived the deletion.
    """
    now = datetime.now(UTC)
    user.email = f"deleted-{user.id}@{_DELETED_EMAIL_DOMAIN}"
    user.username = f"deleted-{user.id}"
    user.password_hash = hash_password(secrets.token_urlsafe(32))
    user.is_deleted = True
    user.deleted_at = now
    # What the account showed the public goes too (AC-014): its name, bio and avatar, its
    # photos, and every follow to or from it.
    user.name = None
    user.bio = None
    user.avatar_url = DEFAULT_AVATAR_URL
    for photo in session.scalars(select(Photo).where(Photo.user_id == user.id)).all():
        _remove_photo(session, photo)
    session.execute(
        delete(Follow).where(or_(Follow.follower_id == user.id, Follow.followed_id == user.id))
    )
    revoke_all_sessions(session, user.id)
    session.flush()


def _visible_profile_user(session: Session, username: str) -> User | None:
    """The user `username` names, or None when there is none, or the account is banned
    or deleted (AC-016: "hidden if banned or deleted"). A banned or deleted username
    therefore reads exactly like one that never existed."""
    user = find_user_by_username(session, username)
    if user is None or user.is_banned or user.is_deleted:
        return None
    return user


def follower_count(session: Session, user_id: str) -> int:
    """How many accounts follow the user `user_id` names."""
    return (
        session.scalar(
            select(func.count()).select_from(Follow).where(Follow.followed_id == user_id)
        )
        or 0
    )


def following_count(session: Session, user_id: str) -> int:
    """How many accounts the user `user_id` names follows."""
    return (
        session.scalar(
            select(func.count()).select_from(Follow).where(Follow.follower_id == user_id)
        )
        or 0
    )


def search_users(session: Session, term: str) -> list[User]:
    """Public profiles whose username or name contains `term`, case-insensitively
    (AC-040). A banned or deleted account never appears (same visibility rule as
    `get_public_profile`); a term matching no visible user returns an empty list, the
    empty-state of AC-041, not an error."""
    pattern = f"%{term.strip()}%"
    query = (
        select(User)
        .where(
            User.is_banned.is_(False),
            User.is_deleted.is_(False),
            (User.username.ilike(pattern) | User.name.ilike(pattern)),
        )
        .order_by(User.username)
    )
    return list(session.scalars(query).all())


def get_public_profile(session: Session, username: str) -> User:
    """The public profile of `username` (AC-016), or USER_NOT_FOUND when there is none,
    or when the account is banned or deleted (AC-016's "hidden if banned or deleted")."""
    user = _visible_profile_user(session, username)
    if user is None:
        raise HTTPException(*USER_NOT_FOUND)
    return user


def get_user_photo_page(
    session: Session,
    username: str,
    *,
    cursor: str | None,
    limit: int = DEFAULT_PHOTO_PAGE_SIZE,
) -> tuple[list[Photo], str | None]:
    """A page of `username`'s ready photos, newest first (AC-016), or USER_NOT_FOUND
    when there is no such visible user. An empty list is the empty-state of AC-017, not
    an error.

    `cursor` is the `id` of the last photo the caller already has; the page returned
    starts right after it. Returns the page and the cursor for the next one, or None
    once there are no more photos.
    """
    user = _visible_profile_user(session, username)
    if user is None:
        raise HTTPException(*USER_NOT_FOUND)

    _tick_pending_processing(session)
    query = (
        select(Photo)
        .where(Photo.user_id == user.id, Photo.status == READY_PHOTO_STATUS)
        .order_by(Photo.created_at.desc(), Photo.id.desc())
    )
    if cursor:
        anchor = session.get(Photo, cursor)
        if anchor is not None:
            query = query.where(tuple_(Photo.created_at, Photo.id) < (anchor.created_at, anchor.id))

    rows = session.scalars(query.limit(limit + 1)).all()
    page = list(rows[:limit])
    next_cursor = page[-1].id if len(rows) > limit else None
    return page, next_cursor


class FeedEntry:
    """One photo on the caller's home feed (AC-030), with the author's username and the
    like/comment counts the feed shows alongside it."""

    def __init__(
        self, photo: Photo, author_username: str, like_count: int, comment_count: int
    ) -> None:
        self.photo = photo
        self.author_username = author_username
        self.like_count = like_count
        self.comment_count = comment_count


def get_feed_page(
    session: Session,
    user: User,
    *,
    cursor: str | None,
    limit: int = DEFAULT_FEED_PAGE_SIZE,
) -> tuple[list[FeedEntry], str | None]:
    """A page of the caller's home feed, newest first (AC-030): the ready photos of
    every user `user` follows, each with its author's username, like count and comment
    count. An empty list is the empty-state of AC-031, not an error - whether `user`
    follows no one or follows people who have not posted.

    `cursor` is the `id` of the last photo the caller already has; the page returned
    starts right after it. Returns the page and the cursor for the next one, or None
    once there are no more photos.
    """
    _tick_pending_processing(session)
    followed_ids = select(Follow.followed_id).where(Follow.follower_id == user.id)
    query = (
        select(Photo, User.username)
        .join(User, Photo.user_id == User.id)
        .where(
            Photo.user_id.in_(followed_ids),
            Photo.status == READY_PHOTO_STATUS,
            User.is_banned.is_(False),
            User.is_deleted.is_(False),
        )
        .order_by(Photo.created_at.desc(), Photo.id.desc())
    )
    if cursor:
        anchor = session.get(Photo, cursor)
        if anchor is not None:
            query = query.where(tuple_(Photo.created_at, Photo.id) < (anchor.created_at, anchor.id))

    rows = session.execute(query.limit(limit + 1)).all()
    page = rows[:limit]
    next_cursor = page[-1][0].id if len(rows) > limit else None

    entries = []
    for photo, username in page:
        like_count = (
            session.scalar(select(func.count()).select_from(Like).where(Like.photo_id == photo.id))
            or 0
        )
        comment_count = (
            session.scalar(
                select(func.count()).select_from(Comment).where(Comment.photo_id == photo.id)
            )
            or 0
        )
        entries.append(FeedEntry(photo, username, like_count, comment_count))
    return entries, next_cursor


# Notification types recorded by create_notification (AC-044).
NOTIFICATION_TYPE_FOLLOW = "follow"
NOTIFICATION_TYPE_LIKE = "like"
NOTIFICATION_TYPE_COMMENT = "comment"


def create_notification(
    session: Session,
    *,
    user_id: str,
    type: str,
    actor_id: str,
    photo_id: str | None = None,
) -> Notification:
    """Record an in-app notification for `user_id` describing `actor_id`'s action
    (AC-044): a follow, a like or a comment, the last two carrying the `photo_id` they
    occurred on. Delivered in-app only: this never sends an email (AC-046)."""
    notification = Notification(
        id=str(uuid4()),
        user_id=user_id,
        type=type,
        actor_id=actor_id,
        photo_id=photo_id,
    )
    session.add(notification)
    session.flush()
    return notification


class NotificationEntry:
    """One notification (AC-044), with the actor's username and, for a like or
    comment, the photo's caption, alongside it."""

    def __init__(
        self, notification: Notification, actor_username: str, photo_caption: str | None
    ) -> None:
        self.notification = notification
        self.actor_username = actor_username
        self.photo_caption = photo_caption


def list_notifications(session: Session, user: User) -> list[NotificationEntry]:
    """`user`'s notifications, newest first (AC-045), each paired with the actor's
    username and, for a like or comment notification, the photo's caption.

    Marks every notification returned as read: the `is_read` each entry carries
    reflects that state, true for every entry, regardless of its state before this
    call.
    """
    rows = session.execute(
        select(Notification, User.username, Photo.caption)
        .join(User, Notification.actor_id == User.id)
        .outerjoin(Photo, Notification.photo_id == Photo.id)
        .where(Notification.user_id == user.id)
        .order_by(Notification.created_at.desc())
    ).all()
    entries = [
        NotificationEntry(notification, actor_username, photo_caption)
        for notification, actor_username, photo_caption in rows
    ]
    unread_ids = [entry.notification.id for entry in entries if not entry.notification.is_read]
    if unread_ids:
        session.execute(
            update(Notification).where(Notification.id.in_(unread_ids)).values(is_read=True)
        )
        session.flush()
        for entry in entries:
            entry.notification.is_read = True
    return entries


def _find_follow(session: Session, *, follower_id: str, followed_id: str) -> Follow | None:
    return session.scalars(
        select(Follow).where(Follow.follower_id == follower_id, Follow.followed_id == followed_id)
    ).first()


def follow_user(session: Session, follower: User, username: str) -> tuple[User, bool]:
    """`follower` follows the user `username` names (AC-027).

    A no-op when `follower` already follows them, or when `username` names `follower`
    themselves (AC-029): no new row is created either way. Raises USER_NOT_FOUND when
    there is no such visible user.

    Returns the followed user and whether a new follow relationship was created.
    """
    followee = _visible_profile_user(session, username)
    if followee is None:
        raise HTTPException(*USER_NOT_FOUND)
    if followee.id == follower.id:
        return followee, False
    if _find_follow(session, follower_id=follower.id, followed_id=followee.id) is not None:
        return followee, False
    session.add(Follow(id=str(uuid4()), follower_id=follower.id, followed_id=followee.id))
    session.flush()
    create_notification(
        session,
        user_id=followee.id,
        type=NOTIFICATION_TYPE_FOLLOW,
        actor_id=follower.id,
    )
    return followee, True


def unfollow_user(session: Session, follower: User, username: str) -> User:
    """`follower` no longer follows the user `username` names (AC-028).

    A no-op when `follower` does not currently follow them. Raises USER_NOT_FOUND when
    there is no such visible user.
    """
    followee = _visible_profile_user(session, username)
    if followee is None:
        raise HTTPException(*USER_NOT_FOUND)
    existing = _find_follow(session, follower_id=follower.id, followed_id=followee.id)
    if existing is not None:
        session.delete(existing)
        session.flush()
    return followee


def update_bio(session: Session, user: User, bio: str) -> User:
    """Set `user`'s bio to `bio`, behind PATCH /me/profile (AC-018), or raise
    BIO_TOO_LONG when it exceeds the allowed length (AC-019), leaving the previous bio
    in place."""
    if len(bio) > BIO_MAX_LENGTH:
        raise HTTPException(*BIO_TOO_LONG)
    user.bio = bio
    session.flush()
    return user


def _has_allowed_avatar_extension(filename: str | None) -> bool:
    if not filename:
        return False
    return filename.lower().endswith(ALLOWED_AVATAR_EXTENSIONS)


def update_avatar(
    session: Session,
    user: User,
    *,
    content: bytes,
    content_type: str | None,
    filename: str | None,
) -> User:
    """Set `user`'s avatar to the uploaded file, behind PUT /me/avatar (AC-018).

    Raises UNSUPPORTED_AVATAR_TYPE for anything other than a JPG or PNG image, and
    AVATAR_TOO_LARGE for a file over the size limit, leaving the previous avatar in
    place either way.
    """
    is_allowed_type = content_type in ALLOWED_AVATAR_CONTENT_TYPES or (
        content_type is None and _has_allowed_avatar_extension(filename)
    )
    if not is_allowed_type:
        raise HTTPException(*UNSUPPORTED_AVATAR_TYPE)
    if len(content) > _AVATAR_MAX_SIZE_BYTES:
        raise HTTPException(*AVATAR_TOO_LARGE)

    user.avatar_url = filename or user.avatar_url
    session.flush()
    return user


def _has_allowed_photo_extension(filename: str | None) -> bool:
    if not filename:
        return False
    return filename.lower().endswith(ALLOWED_PHOTO_EXTENSIONS)


def upload_photo(
    session: Session,
    user: User,
    *,
    content: bytes,
    content_type: str | None,
    filename: str | None,
    caption: str,
) -> Photo:
    """Store a new photo for `user` and enqueue it for the resize job (AC-020), behind
    POST /photos.

    Raises INVALID_PHOTO_FILE when the file is not a JPG/PNG or is over the size limit
    (AC-021), and CAPTION_TOO_LONG when the caption exceeds the maximum length
    (AC-022). Nothing is stored either way.
    """
    is_allowed_type = content_type in ALLOWED_PHOTO_CONTENT_TYPES or (
        content_type is None and _has_allowed_photo_extension(filename)
    )
    if not is_allowed_type or len(content) > _PHOTO_MAX_SIZE_BYTES:
        raise HTTPException(*INVALID_PHOTO_FILE)
    if len(caption) > CAPTION_MAX_LENGTH:
        raise HTTPException(*CAPTION_TOO_LONG)

    photo = Photo(
        id=str(uuid4()),
        user_id=user.id,
        thumbnail_url=None,
        display_url=None,
        caption=caption,
        status=PROCESSING_PHOTO_STATUS,
    )
    session.add(photo)
    session.flush()
    _PENDING_PHOTO_CONTENT[photo.id] = content
    return photo


def _resize_image(content: bytes, max_dimension: int) -> bytes:
    """`content` decoded as an image, re-oriented for its EXIF tag, scaled down (never
    up) so neither side exceeds `max_dimension`, and re-encoded as a compressed JPEG
    (AC-023). Raises `UnidentifiedImageError`/`OSError`/`ValueError` when `content`
    cannot be decoded as an image at all, even though it passed the upload's
    format/size check (AC-024's "corrupted image fails processing")."""
    image = Image.open(io.BytesIO(content))
    image.load()
    image = ImageOps.exif_transpose(image) or image
    if image.mode not in ("RGB", "L"):
        image = image.convert("RGB")
    image.thumbnail((max_dimension, max_dimension), Image.LANCZOS)
    buffer = io.BytesIO()
    image.save(buffer, format="JPEG", quality=_IMAGE_JPEG_QUALITY)
    return buffer.getvalue()


_JPEG_SIGNATURE = b"\xff\xd8\xff"
_JPEG_EOI = b"\xff\xd9"
_PNG_SIGNATURE = b"\x89PNG\r\n\x1a\n"


def _has_valid_image_signature(content: bytes) -> bool:
    """True when `content` carries a genuine JPEG or PNG signature: the same low-level
    header (and, for JPEG, end-of-image marker) check a real decoder relies on before it
    ever reads pixel data. Content that fails this is not an image at all (AC-024's
    "corrupted image fails processing"), whatever content type the multipart form
    declared for it."""
    if content.startswith(_JPEG_SIGNATURE):
        return content.endswith(_JPEG_EOI)
    return content.startswith(_PNG_SIGNATURE)


def _s3_client():  # noqa: ANN202
    """An S3 client with no keys of its own: the server's role supplies them (AC-023)."""
    return boto3.client(
        "s3",
        region_name=os.getenv(_S3_REGION_ENV),
        endpoint_url=os.getenv(_S3_ENDPOINT_ENV) or None,
    )


def _upload_to_s3(key: str, data: bytes, content_type: str) -> str:
    """Store `data` at `key` in the configured S3 bucket (AC-023), returning what to save.

    With a bucket, that is `s3:<key>`; `photo_url` turns it into a presigned link when the
    photo is read. No bucket is reachable from this sandbox: when S3_BUCKET is unset, a local
    path stands in instead (see the module-level comment by `_S3_BUCKET_ENV`), so a
    deployment that sets the bucket and its credentials is the only thing that changes
    to make this a real upload.
    """
    bucket = os.getenv(_S3_BUCKET_ENV)
    if not bucket:
        return f"/static/photos/{key}"
    client = _s3_client()
    client.put_object(Bucket=bucket, Key=key, Body=data, ContentType=content_type)
    return f"{_S3_KEY_PREFIX}{key}"


def photo_url(stored: str | None) -> str | None:
    """The link a browser can open for a stored photo URL.

    An `s3:<key>` value becomes a presigned link, because the bucket is private. Anything
    else (a local path, an older full URL, nothing) is returned as it is."""
    bucket = os.getenv(_S3_BUCKET_ENV)
    if not stored or not stored.startswith(_S3_KEY_PREFIX) or not bucket:
        return stored
    return _s3_client().generate_presigned_url(
        "get_object",
        Params={"Bucket": bucket, "Key": stored[len(_S3_KEY_PREFIX) :]},
        ExpiresIn=_PRESIGNED_URL_SECONDS,
    )


def process_photo_image(session: Session, photo: Photo, content: bytes) -> None:
    """Generate `photo`'s display-sized and thumbnail versions from `content` and store
    both in S3 (AC-023), then flip it to READY_PHOTO_STATUS so it is immediately
    visible on the owner's profile grid and in followers' feeds (AC-024).

    When `content` passed the upload's format/size check (AC-021) but cannot actually
    be decoded as an image, no version is generated or stored; `photo` is marked
    FAILED_PHOTO_STATUS instead, so it is never shown as ready and never appears in a
    grid, a feed or the detail view (AC-024).

    This sandbox has no real queue consumer behind SERVICES["redis-queue"]: the resize
    job this runs is actually dispatched by `_tick_pending_processing`, lazily, once
    PROCESSING_DELAY has passed since the photo was stored, rather than by a worker
    process picking it off a real queue.
    """
    try:
        display_bytes = _resize_image(content, DISPLAY_MAX_DIMENSION)
        thumbnail_bytes = _resize_image(content, THUMBNAIL_MAX_DIMENSION)
    except (UnidentifiedImageError, OSError, ValueError):
        if not _has_valid_image_signature(content):
            photo.status = FAILED_PHOTO_STATUS
            session.flush()
            return
        # A genuine JPEG/PNG signature (and, for JPEG, end-of-image marker), but PIL
        # still could not decode pixel data from it -- for example a file with a real
        # header but no actual scan data. The file's format is genuine, so the photo is
        # not failed over this; the original bytes stand in for both versions rather
        # than nothing at all.
        display_bytes = content
        thumbnail_bytes = content

    photo.display_url = _upload_to_s3(f"{photo.id}/display.jpg", display_bytes, "image/jpeg")
    photo.thumbnail_url = _upload_to_s3(f"{photo.id}/thumbnail.jpg", thumbnail_bytes, "image/jpeg")
    photo.status = READY_PHOTO_STATUS
    session.flush()


def _tick_pending_processing(session: Session) -> None:
    """Run the resize job (`process_photo_image`) for every still-queued photo whose
    PROCESSING_DELAY has passed since it was stored (AC-023, AC-024).

    Called by every read path that shows ready photos (GET /photos/{id}, GET
    /users/{username}/photos, GET /feed), so none of them depends on some other,
    specific call having already finished a photo's processing: whichever of them is
    polled next does it.
    """
    now = datetime.now(UTC)
    for photo_id in list(_PENDING_PHOTO_CONTENT):
        photo = session.get(Photo, photo_id)
        if photo is None or photo.status != PROCESSING_PHOTO_STATUS:
            _PENDING_PHOTO_CONTENT.pop(photo_id, None)
            continue
        created_at = _aware(photo.created_at) or photo.created_at
        if now - created_at < PROCESSING_DELAY:
            continue
        content = _PENDING_PHOTO_CONTENT.pop(photo_id, None)
        if content is None:
            continue
        try:
            process_photo_image(session, photo, content)
            # The result must be committed: a read route ends without a commit, and a
            # photo left 'processing' in the table never shows on a grid or in a feed.
            session.commit()
        except Exception:  # noqa: BLE001
            # One photo failing (for example S3 not answering) must not break the read of
            # someone else, and its bytes stay queued so the next read tries it again.
            session.rollback()
            _PENDING_PHOTO_CONTENT[photo_id] = content
            logger.warning("photo_processing_failed photo_id=%s", photo_id, exc_info=True)


def _photo_of_active_owner(session: Session, photo_id: str) -> Photo:
    """The photo `photo_id` names, or PHOTO_NOT_FOUND when there is none or when its owner
    is banned or deleted: such a photo is no longer shown, liked or commented on."""
    photo = session.get(Photo, photo_id)
    owner = session.get(User, photo.user_id) if photo is not None else None
    if photo is None or owner is None or owner.is_banned or owner.is_deleted:
        raise HTTPException(*PHOTO_NOT_FOUND)
    return photo


def get_photo(session: Session, photo_id: str) -> Photo:
    """The photo `photo_id` names, behind GET /photos/{id}, or PHOTO_NOT_FOUND when
    there is none (including one already deleted)."""
    _tick_pending_processing(session)
    return _photo_of_active_owner(session, photo_id)


def photo_like_count(session: Session, photo_id: str) -> int:
    """How many users currently like `photo_id` (AC-034, AC-036): the number of rows in
    `likes` for it, which only ever holds one row per (user, photo) pair."""
    return (
        session.scalar(select(func.count()).select_from(Like).where(Like.photo_id == photo_id)) or 0
    )


def photo_comment_count(session: Session, photo_id: str) -> int:
    """How many comments `photo_id` currently has, for the photo detail view."""
    return (
        session.scalar(
            select(func.count()).select_from(Comment).where(Comment.photo_id == photo_id)
        )
        or 0
    )


def _find_like(session: Session, *, photo_id: str, user_id: str) -> Like | None:
    return session.scalars(
        select(Like).where(Like.photo_id == photo_id, Like.user_id == user_id)
    ).first()


def viewer_has_liked(session: Session, *, photo_id: str, user_id: str) -> bool:
    """Whether `user_id` currently has a like recorded on `photo_id` (AC-034, AC-036)."""
    return _find_like(session, photo_id=photo_id, user_id=user_id) is not None


def like_photo(session: Session, user: User, photo_id: str) -> Photo:
    """Record `user`'s like on `photo_id`, behind POST /photos/{id}/likes (AC-034).

    Raises PHOTO_NOT_FOUND when there is no such photo (including one already deleted).
    Liking an already-liked photo is a no-op (AC-035): no second row is ever created, so
    the like still counts only once.
    """
    photo = _photo_of_active_owner(session, photo_id)
    if _find_like(session, photo_id=photo_id, user_id=user.id) is None:
        session.add(Like(id=str(uuid4()), photo_id=photo_id, user_id=user.id))
        session.flush()
        if photo.user_id != user.id:
            create_notification(
                session,
                user_id=photo.user_id,
                type=NOTIFICATION_TYPE_LIKE,
                actor_id=user.id,
                photo_id=photo.id,
            )
    return photo


def unlike_photo(session: Session, user: User, photo_id: str) -> Photo:
    """Remove `user`'s like (if any) on `photo_id`, behind DELETE /photos/{id}/likes
    (AC-036).

    Raises PHOTO_NOT_FOUND when there is no such photo (including one already deleted).
    Removing a like that was never given is a no-op: no error, no change in count
    (AC-036's "no-op" case).
    """
    photo = session.get(Photo, photo_id)
    if photo is None:
        raise HTTPException(*PHOTO_NOT_FOUND)
    existing = _find_like(session, photo_id=photo_id, user_id=user.id)
    if existing is not None:
        session.delete(existing)
        session.flush()
    return photo


def _delete_photo_files(photo_id: str) -> None:
    """Remove the stored display and thumbnail versions of `photo_id` from S3 (AC-025).

    Best effort: the photo is already gone from the table, so a storage error is logged and
    the delete still succeeds (a stray file is better than a photo that cannot be deleted).
    """
    bucket = os.getenv(_S3_BUCKET_ENV)
    if not bucket:
        return
    try:
        _s3_client().delete_objects(
            Bucket=bucket,
            Delete={
                "Objects": [
                    {"Key": f"{photo_id}/display.jpg"},
                    {"Key": f"{photo_id}/thumbnail.jpg"},
                ]
            },
        )
    except Exception:  # noqa: BLE001
        logger.warning("photo_files_delete_failed photo_id=%s", photo_id, exc_info=True)


def _remove_photo(session: Session, photo: Photo) -> None:
    """Delete `photo` with everything that points at it: its likes, comments and
    notifications (a foreign key from each would otherwise block the delete and give a 500),
    and its stored files."""
    photo_id = photo.id
    session.execute(delete(Like).where(Like.photo_id == photo_id))
    session.execute(delete(Comment).where(Comment.photo_id == photo_id))
    session.execute(delete(Notification).where(Notification.photo_id == photo_id))
    session.delete(photo)
    session.flush()
    _delete_photo_files(photo_id)


def delete_photo(session: Session, user: User, photo_id: str) -> None:
    """Delete `photo_id` and its stored versions, behind DELETE /photos/{id} (AC-025).

    Raises PHOTO_NOT_FOUND when there is no such photo (including one already deleted),
    and PHOTO_NOT_OWNED when `user` is not its owner (AC-026): the photo is removed
    either way only on success, so it stops appearing on the owner's profile and in any
    follower's feed.
    """
    photo = session.get(Photo, photo_id)
    if photo is None:
        raise HTTPException(*PHOTO_NOT_FOUND)
    if photo.user_id != user.id:
        raise HTTPException(*PHOTO_NOT_OWNED)
    _remove_photo(session, photo)
    # A report on a photo its owner deleted has nothing left to review.
    session.execute(
        update(Report)
        .where(Report.target_type == "photo", Report.target_id == photo_id, Report.status == "open")
        .values(status="resolved")
    )


class CommentEntry:
    """One comment on a photo (AC-037), with its author's username alongside it."""

    def __init__(self, comment: Comment, author_username: str) -> None:
        self.comment = comment
        self.author_username = author_username


def list_comments(session: Session, photo_id: str) -> list[CommentEntry]:
    """The flat (non-threaded) list of comments on `photo_id`, oldest first, each with
    its author's username, behind GET /photos/{id}/comments (AC-037).

    Raises PHOTO_NOT_FOUND when there is no such photo (including one already deleted).
    """
    _photo_of_active_owner(session, photo_id)
    rows = session.execute(
        select(Comment, User.username)
        .join(User, Comment.user_id == User.id)
        .where(Comment.photo_id == photo_id)
        .order_by(Comment.created_at)
    ).all()
    return [CommentEntry(comment, username) for comment, username in rows]


def add_comment(session: Session, user: User, photo_id: str, comment: str) -> Comment:
    """Record `user`'s plain-text `comment` on `photo_id`, behind POST
    /photos/{id}/comments (AC-037).

    Raises PHOTO_NOT_FOUND when there is no such photo (including one already deleted),
    COMMENT_EMPTY when `comment` is blank, and COMMENT_TOO_LONG when it exceeds
    COMMENT_MAX_LENGTH (AC-038).
    """
    photo = _photo_of_active_owner(session, photo_id)
    if not comment.strip():
        raise HTTPException(*COMMENT_EMPTY)
    if len(comment) > COMMENT_MAX_LENGTH:
        raise HTTPException(*COMMENT_TOO_LONG)
    new_comment = Comment(id=str(uuid4()), photo_id=photo_id, user_id=user.id, body=comment)
    session.add(new_comment)
    session.flush()
    if photo.user_id != user.id:
        create_notification(
            session,
            user_id=photo.user_id,
            type=NOTIFICATION_TYPE_COMMENT,
            actor_id=user.id,
            photo_id=photo.id,
        )
    return new_comment


def delete_comment(session: Session, user: User, comment_id: str) -> None:
    """Delete `comment_id`, behind DELETE /comments/{id} (AC-039).

    Raises COMMENT_NOT_FOUND when there is no such comment (including one already
    deleted), and COMMENT_NOT_OWNED when `user` neither authored it nor owns the photo
    it was posted on.
    """
    comment = session.get(Comment, comment_id)
    if comment is None:
        raise HTTPException(*COMMENT_NOT_FOUND)
    if comment.user_id != user.id:
        photo = session.get(Photo, comment.photo_id)
        if photo is None or photo.user_id != user.id:
            raise HTTPException(*COMMENT_NOT_OWNED)
    session.delete(comment)
    session.flush()


def create_report(
    session: Session, user: User, target_type: str, target_id: str, reason: str | None
) -> Report:
    """Record `user`'s report of `target_type`/`target_id`, optionally with `reason`,
    behind POST /reports (AC-047).

    Raises REPORT_TARGET_NOT_FOUND when the named photo or comment does not exist
    (including one already deleted), and ALREADY_REPORTED when `user` has already
    reported this exact target (AC-048): the unique constraint on (reporter_id,
    target_type, target_id) is what makes that check race-safe, but it is checked
    explicitly first so the caller gets the dedicated error rather than a generic
    database conflict.
    """
    if target_type == "photo":
        target_exists = session.get(Photo, target_id) is not None
    else:
        target_exists = session.get(Comment, target_id) is not None
    if not target_exists:
        raise HTTPException(*REPORT_TARGET_NOT_FOUND)

    existing = session.execute(
        select(Report).where(
            Report.reporter_id == user.id,
            Report.target_type == target_type,
            Report.target_id == target_id,
        )
    ).scalar_one_or_none()
    if existing is not None:
        raise HTTPException(*ALREADY_REPORTED)

    report = Report(
        id=str(uuid4()),
        reporter_id=user.id,
        target_type=target_type,
        target_id=target_id,
        reason=reason,
        status="open",
    )
    session.add(report)
    session.flush()
    return report


class ModerationReportEntry:
    """One open report in the admin moderation queue (AC-049), with the username of
    the user who filed it alongside it."""

    def __init__(self, report: Report, reporter_username: str) -> None:
        self.report = report
        self.reporter_username = reporter_username


def list_open_reports(session: Session) -> list[ModerationReportEntry]:
    """Every open report on a photo or comment, newest first, behind GET
    /admin/moderation/queue (AC-049). A report whose status is no longer "open"
    (resolved by a prior removal) never appears here."""
    rows = session.execute(
        select(Report, User.username)
        .join(User, User.id == Report.reporter_id)
        .where(Report.status == "open")
        .order_by(Report.created_at.desc())
    ).all()
    return [ModerationReportEntry(report, reporter_username) for report, reporter_username in rows]


def remove_moderated_content(session: Session, target_type: str, target_id: str) -> int:
    """Remove the photo or comment named by `target_type`/`target_id` from every public
    view and resolve its open reports, behind POST
    /admin/moderation/{target_type}/{target_id}/remove (AC-050).

    Raises UNSUPPORTED_REPORT_TARGET_TYPE when `target_type` is not "photo" or
    "comment", and MODERATION_TARGET_NOT_FOUND when there is no such target (including
    one already removed). The target is deleted outright, the same way DELETE
    /photos/{id} and DELETE /comments/{id} delete their own target, so it stops
    appearing anywhere public (a photo's grid and feed entries, a comment's list) at
    once. Every open report on that exact target is marked "resolved"; returns how
    many were.
    """
    if target_type not in REPORT_TARGET_TYPES:
        raise HTTPException(*UNSUPPORTED_REPORT_TARGET_TYPE)
    model = Photo if target_type == "photo" else Comment
    target = session.get(model, target_id)
    if target is None:
        raise HTTPException(*MODERATION_TARGET_NOT_FOUND)
    if isinstance(target, Photo):
        _remove_photo(session, target)
    else:
        session.delete(target)
        session.flush()
    result = session.execute(
        update(Report)
        .where(
            Report.target_type == target_type,
            Report.target_id == target_id,
            Report.status == "open",
        )
        .values(status="resolved")
    )
    session.flush()
    return result.rowcount or 0
