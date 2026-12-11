"""Unit tests for the logic behind GET /users/{username} and GET /users/{username}/photos
(AC-016, AC-017).

Runs against an in-memory SQLite database, the same way tests/unit/test_account_service.py
does, exercising the service functions directly: no HTTP, no migration history.
"""

from collections.abc import Iterator
from datetime import UTC, datetime, timedelta
from uuid import uuid4

import pytest
from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.database import Base
from app.errors import AVATAR_MAX_SIZE_MB, BIO_MAX_LENGTH
from app.models import Follow, Photo, User
from app.services import (
    follower_count,
    following_count,
    get_public_profile,
    get_user_photo_page,
    update_avatar,
    update_bio,
)


@pytest.fixture
def session() -> Iterator[Session]:
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        yield db


def _make_user(
    session: Session,
    *,
    username: str,
    email: str | None = None,
    bio: str | None = None,
    avatar_url: str | None = None,
    is_banned: bool = False,
    is_deleted: bool = False,
) -> User:
    user = User(
        id=str(uuid4()),
        email=email or f"{username}@example.com",
        username=username,
        password_hash="hash",
        role="user",
        age_confirmed=True,
        email_verified=True,
        bio=bio,
        avatar_url=avatar_url,
        is_banned=is_banned,
        is_deleted=is_deleted,
    )
    session.add(user)
    session.flush()
    return user


def _make_photo(
    session: Session, user: User, *, created_at: datetime, status: str = "ready"
) -> Photo:
    photo = Photo(
        id=str(uuid4()),
        user_id=user.id,
        thumbnail_url=f"https://example.com/{uuid4()}.jpg",
        status=status,
        created_at=created_at,
    )
    session.add(photo)
    session.flush()
    return photo


def _make_follow(session: Session, *, follower: User, followed: User) -> Follow:
    follow = Follow(id=str(uuid4()), follower_id=follower.id, followed_id=followed.id)
    session.add(follow)
    session.flush()
    return follow


def test_ac016_returns_profile_fields_with_follower_and_following_counts(session: Session) -> None:
    maria = _make_user(session, username="maria_photos", bio="Travel lover", avatar_url="a.jpg")
    for i in range(42):
        _make_follow(session, follower=_make_user(session, username=f"fan{i}"), followed=maria)
    for i in range(15):
        _make_follow(session, follower=maria, followed=_make_user(session, username=f"star{i}"))

    profile = get_public_profile(session, "maria_photos")

    assert profile.username == "maria_photos"
    assert profile.bio == "Travel lover"
    assert profile.avatar_url == "a.jpg"
    assert follower_count(session, profile.id) == 42
    assert following_count(session, profile.id) == 15


def test_ac016_photos_are_returned_newest_first(session: Session) -> None:
    maria = _make_user(session, username="maria_photos")
    base = datetime(2026, 12, 10, 9, 0, tzinfo=UTC)
    photo_a = _make_photo(session, maria, created_at=base)
    photo_b = _make_photo(session, maria, created_at=base + timedelta(hours=1))
    photo_c = _make_photo(session, maria, created_at=base + timedelta(hours=2))

    photos, next_cursor = get_user_photo_page(session, "maria_photos", cursor=None)

    assert [photo.id for photo in photos] == [photo_c.id, photo_b.id, photo_a.id]
    assert next_cursor is None


def test_ac016_unknown_username_raises_user_not_found(session: Session) -> None:
    with pytest.raises(HTTPException) as excinfo:
        get_public_profile(session, "ghost_user_404")

    assert excinfo.value.status_code == 404


def test_ac016_banned_users_profile_is_hidden(session: Session) -> None:
    _make_user(session, username="banned_jay", is_banned=True)

    with pytest.raises(HTTPException) as excinfo:
        get_public_profile(session, "banned_jay")

    assert excinfo.value.status_code == 404


def test_ac016_deleted_users_profile_is_hidden(session: Session) -> None:
    _make_user(session, username="deleted_dani", is_deleted=True)

    with pytest.raises(HTTPException) as excinfo:
        get_public_profile(session, "deleted_dani")

    assert excinfo.value.status_code == 404


def test_ac016_banned_users_photos_are_hidden(session: Session) -> None:
    banned = _make_user(session, username="banned_jay", is_banned=True)
    _make_photo(session, banned, created_at=datetime.now(UTC))

    with pytest.raises(HTTPException) as excinfo:
        get_user_photo_page(session, "banned_jay", cursor=None)

    assert excinfo.value.status_code == 404


def test_ac017_user_with_no_photos_gets_an_empty_list(session: Session) -> None:
    _make_user(session, username="luis_newbie", bio="Just joined!", avatar_url="l.jpg")

    photos, next_cursor = get_user_photo_page(session, "luis_newbie", cursor=None)

    assert photos == []
    assert next_cursor is None


def test_ac017_profile_fields_still_returned_with_no_photos(session: Session) -> None:
    _make_user(session, username="luis_newbie", bio="Just joined!", avatar_url="l.jpg")

    profile = get_public_profile(session, "luis_newbie")

    assert profile.username == "luis_newbie"
    assert profile.bio == "Just joined!"
    assert profile.avatar_url == "l.jpg"
    assert follower_count(session, profile.id) == 0
    assert following_count(session, profile.id) == 0


def test_ac016_non_ready_photos_are_excluded_from_the_grid(session: Session) -> None:
    maria = _make_user(session, username="maria_photos")
    _make_photo(session, maria, created_at=datetime.now(UTC), status="processing")
    ready = _make_photo(session, maria, created_at=datetime.now(UTC))

    photos, _ = get_user_photo_page(session, "maria_photos", cursor=None)

    assert [photo.id for photo in photos] == [ready.id]


def test_ac016_photo_page_returns_a_cursor_when_more_remain(session: Session) -> None:
    maria = _make_user(session, username="maria_photos")
    base = datetime(2026, 12, 10, 9, 0, tzinfo=UTC)
    for i in range(3):
        _make_photo(session, maria, created_at=base + timedelta(hours=i))

    photos, next_cursor = get_user_photo_page(session, "maria_photos", cursor=None, limit=2)

    assert len(photos) == 2
    assert next_cursor == photos[-1].id

    rest, rest_cursor = get_user_photo_page(session, "maria_photos", cursor=next_cursor, limit=2)

    assert len(rest) == 1
    assert rest_cursor is None


def test_ac018_saves_a_bio_within_the_length_limit(session: Session) -> None:
    mia = _make_user(session, username="mia_dev", bio="Hi, I'm Mia.")

    updated = update_bio(session, mia, "Travel photographer based in Lisbon.")

    assert updated.bio == "Travel photographer based in Lisbon."


def test_ac019_rejects_a_bio_longer_than_the_maximum_and_keeps_the_previous_one(
    session: Session,
) -> None:
    mia = _make_user(session, username="mia_dev", bio="Hi, I'm Mia.")
    overlong = ("Lorem ipsum dolor sit amet, consectetur adipiscing elit. " * 9)[:500]
    assert len(overlong) > BIO_MAX_LENGTH

    with pytest.raises(HTTPException) as excinfo:
        update_bio(session, mia, overlong)

    assert excinfo.value.status_code == 422
    assert str(BIO_MAX_LENGTH) in str(excinfo.value.detail)
    assert mia.bio == "Hi, I'm Mia."


def test_ac018_saves_a_jpg_avatar_within_the_size_limit(session: Session) -> None:
    mia = _make_user(session, username="mia_dev", avatar_url="avatar-mia-old.jpg")

    updated = update_avatar(
        session,
        mia,
        content=b"x" * (2 * 1024 * 1024),
        content_type="image/jpeg",
        filename="avatar-mia-ok.jpg",
    )

    assert updated.avatar_url == "avatar-mia-ok.jpg"


def test_ac018_saves_a_png_avatar_within_the_size_limit(session: Session) -> None:
    mia = _make_user(session, username="mia_dev")

    updated = update_avatar(
        session,
        mia,
        content=b"x" * 1024,
        content_type="image/png",
        filename="avatar-mia.png",
    )

    assert updated.avatar_url == "avatar-mia.png"


def test_ac018_rejects_an_oversized_avatar_and_keeps_the_previous_one(session: Session) -> None:
    mia = _make_user(session, username="mia_dev", avatar_url="avatar-mia-old.jpg")
    oversized = b"x" * ((AVATAR_MAX_SIZE_MB + 1) * 1024 * 1024)

    with pytest.raises(HTTPException) as excinfo:
        update_avatar(
            session,
            mia,
            content=oversized,
            content_type="image/jpeg",
            filename="avatar-mia-big.jpg",
        )

    assert excinfo.value.status_code == 422
    assert mia.avatar_url == "avatar-mia-old.jpg"


def test_ac018_rejects_an_unsupported_avatar_type_and_keeps_the_previous_one(
    session: Session,
) -> None:
    mia = _make_user(session, username="mia_dev", avatar_url="avatar-mia-old.jpg")

    with pytest.raises(HTTPException) as excinfo:
        update_avatar(
            session,
            mia,
            content=b"x" * 1024,
            content_type="image/gif",
            filename="avatar-mia.gif",
        )

    assert excinfo.value.status_code == 422
    assert mia.avatar_url == "avatar-mia-old.jpg"
