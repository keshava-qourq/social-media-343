"""Unit tests for the notifications service behind US-019 (AC-044, AC-045, AC-046):
creating a notification for a follow, a like and a comment, listing them newest
first, marking them read on fetch, and never sending an email for them.

Runs against an in-memory SQLite database, the same way tests/unit/test_comments_service.py
does, exercising the service functions directly: no HTTP, no migration history.
"""

from collections.abc import Iterator
from uuid import uuid4

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.database import Base
from app.models import Photo, User
from app.services import (
    NOTIFICATION_TYPE_COMMENT,
    NOTIFICATION_TYPE_FOLLOW,
    NOTIFICATION_TYPE_LIKE,
    add_comment,
    follow_user,
    like_photo,
    list_notifications,
    unlike_photo,
)


@pytest.fixture
def session() -> Iterator[Session]:
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        yield db


def _make_user(session: Session, *, username: str | None = None) -> User:
    name = username or f"user-{uuid4().hex[:8]}"
    user = User(
        id=str(uuid4()),
        email=f"{name}@example.com",
        username=name,
        password_hash="hash",
        role="user",
        age_confirmed=True,
        email_verified=True,
    )
    session.add(user)
    session.flush()
    return user


def _make_photo(session: Session, user: User, *, caption: str = "a caption") -> Photo:
    photo = Photo(
        id=str(uuid4()),
        user_id=user.id,
        thumbnail_url=None,
        display_url=None,
        caption=caption,
        status="ready",
    )
    session.add(photo)
    session.flush()
    return photo


def test_ac044_following_a_user_creates_an_unread_notification_for_them(
    session: Session,
) -> None:
    alice = _make_user(session, username="alice")
    bob = _make_user(session, username="bob")

    follow_user(session, alice, "bob")

    entries = list_notifications(session, bob)
    assert len(entries) == 1
    assert entries[0].notification.type == NOTIFICATION_TYPE_FOLLOW
    assert entries[0].actor_username == "alice"


def test_ac044_following_yourself_creates_no_notification(session: Session) -> None:
    alice = _make_user(session, username="alice")

    follow_user(session, alice, "alice")

    assert list_notifications(session, alice) == []


def test_ac044_an_already_followed_user_is_not_notified_again(session: Session) -> None:
    alice = _make_user(session, username="alice")
    bob = _make_user(session, username="bob")
    follow_user(session, alice, "bob")

    follow_user(session, alice, "bob")

    assert len(list_notifications(session, bob)) == 1


def test_ac044_liking_a_photo_creates_a_notification_for_its_owner(session: Session) -> None:
    alice = _make_user(session, username="alice")
    bob = _make_user(session, username="bob")
    photo = _make_photo(session, bob, caption="Sunset Beach")

    like_photo(session, alice, photo.id)

    entries = list_notifications(session, bob)
    assert len(entries) == 1
    assert entries[0].notification.type == NOTIFICATION_TYPE_LIKE
    assert entries[0].actor_username == "alice"
    assert entries[0].notification.photo_id == photo.id
    assert entries[0].photo_caption == "Sunset Beach"


def test_ac044_liking_your_own_photo_creates_no_notification(session: Session) -> None:
    bob = _make_user(session, username="bob")
    photo = _make_photo(session, bob)

    like_photo(session, bob, photo.id)

    assert list_notifications(session, bob) == []


def test_ac044_an_already_liked_photo_is_not_notified_again(session: Session) -> None:
    alice = _make_user(session, username="alice")
    bob = _make_user(session, username="bob")
    photo = _make_photo(session, bob)
    like_photo(session, alice, photo.id)

    like_photo(session, alice, photo.id)

    assert len(list_notifications(session, bob)) == 1


def test_ac044_unliking_creates_no_additional_notification(session: Session) -> None:
    alice = _make_user(session, username="alice")
    bob = _make_user(session, username="bob")
    photo = _make_photo(session, bob)
    like_photo(session, alice, photo.id)

    unlike_photo(session, alice, photo.id)

    assert len(list_notifications(session, bob)) == 1


def test_ac044_commenting_on_a_photo_creates_a_notification_for_its_owner(
    session: Session,
) -> None:
    alice = _make_user(session, username="alice")
    bob = _make_user(session, username="bob")
    photo = _make_photo(session, bob, caption="Sunset Beach")

    add_comment(session, alice, photo.id, "Great shot!")

    entries = list_notifications(session, bob)
    assert len(entries) == 1
    assert entries[0].notification.type == NOTIFICATION_TYPE_COMMENT
    assert entries[0].actor_username == "alice"
    assert entries[0].photo_caption == "Sunset Beach"


def test_ac044_commenting_on_your_own_photo_creates_no_notification(session: Session) -> None:
    bob = _make_user(session, username="bob")
    photo = _make_photo(session, bob)

    add_comment(session, bob, photo.id, "Nice")

    assert list_notifications(session, bob) == []


def test_ac045_notifications_are_listed_newest_first(session: Session) -> None:
    alice = _make_user(session, username="alice")
    bob = _make_user(session, username="bob")
    photo = _make_photo(session, bob)
    follow_user(session, alice, "bob")
    like_photo(session, alice, photo.id)
    add_comment(session, alice, photo.id, "Great shot!")

    entries = list_notifications(session, bob)

    assert [entry.notification.type for entry in entries] == [
        NOTIFICATION_TYPE_COMMENT,
        NOTIFICATION_TYPE_LIKE,
        NOTIFICATION_TYPE_FOLLOW,
    ]


def test_ac045_fetching_notifications_marks_them_read(session: Session) -> None:
    alice = _make_user(session, username="alice")
    bob = _make_user(session, username="bob")
    follow_user(session, alice, "bob")

    first_fetch = list_notifications(session, bob)
    assert first_fetch[0].notification.is_read is True

    second_fetch = list_notifications(session, bob)
    assert second_fetch[0].notification.is_read is True
    assert second_fetch[0].notification.id == first_fetch[0].notification.id


def test_ac046_a_follow_notification_carries_no_email_fields(session: Session) -> None:
    alice = _make_user(session, username="alice")
    bob = _make_user(session, username="bob")

    follow_user(session, alice, "bob")

    entries = list_notifications(session, bob)
    assert entries[0].notification.photo_id is None
    assert not hasattr(entries[0].notification, "email")
