"""Unit tests for the logic behind POST/DELETE /users/{username}/follow
(AC-027, AC-028, AC-029).

Runs against an in-memory SQLite database, the same way
tests/unit/test_profile_service.py does, exercising the service functions directly: no
HTTP, no migration history.
"""

from collections.abc import Iterator
from uuid import uuid4

import pytest
from fastapi import HTTPException
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from app.database import Base
from app.models import Follow, User
from app.services import follow_user, follower_count, unfollow_user


@pytest.fixture
def session() -> Iterator[Session]:
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        yield db


def _make_user(session: Session, *, username: str) -> User:
    user = User(
        id=str(uuid4()),
        email=f"{username}@example.com",
        username=username,
        password_hash="hash",
        role="user",
        age_confirmed=True,
        email_verified=True,
    )
    session.add(user)
    session.flush()
    return user


def _existing_follow(session: Session, *, follower: User, followed: User) -> Follow | None:
    return session.scalars(
        select(Follow).where(Follow.follower_id == follower.id, Follow.followed_id == followed.id)
    ).first()


def test_ac027_following_a_user_creates_a_follow_and_increases_their_follower_count(
    session: Session,
) -> None:
    alice = _make_user(session, username="alice")
    bob = _make_user(session, username="bob")

    followee, created = follow_user(session, alice, "bob")

    assert created is True
    assert followee.id == bob.id
    assert follower_count(session, bob.id) == 1
    assert _existing_follow(session, follower=alice, followed=bob) is not None


def test_ac027_following_an_unknown_username_raises_user_not_found(session: Session) -> None:
    alice = _make_user(session, username="alice")

    with pytest.raises(HTTPException) as excinfo:
        follow_user(session, alice, "doesnotexist123")

    assert excinfo.value.status_code == 404


def test_ac027_following_an_already_followed_user_does_not_double_count(
    session: Session,
) -> None:
    alice = _make_user(session, username="alice")
    bob = _make_user(session, username="bob")
    follow_user(session, alice, "bob")

    followee, created = follow_user(session, alice, "bob")

    assert created is False
    assert followee.id == bob.id
    assert follower_count(session, bob.id) == 1


def test_ac028_unfollowing_a_followed_user_removes_the_follow_and_decreases_their_count(
    session: Session,
) -> None:
    alice = _make_user(session, username="alice")
    bob = _make_user(session, username="bob")
    follow_user(session, alice, "bob")

    followee = unfollow_user(session, alice, "bob")

    assert followee.id == bob.id
    assert follower_count(session, bob.id) == 0
    assert _existing_follow(session, follower=alice, followed=bob) is None


def test_ac028_unfollowing_a_user_not_followed_is_a_no_op(session: Session) -> None:
    alice = _make_user(session, username="alice")
    carol = _make_user(session, username="carol")

    followee = unfollow_user(session, alice, "carol")

    assert followee.id == carol.id
    assert follower_count(session, carol.id) == 0


def test_ac028_unfollowing_an_unknown_username_raises_user_not_found(session: Session) -> None:
    alice = _make_user(session, username="alice")

    with pytest.raises(HTTPException) as excinfo:
        unfollow_user(session, alice, "doesnotexist123")

    assert excinfo.value.status_code == 404


def test_ac029_following_yourself_creates_no_follow_relationship(session: Session) -> None:
    alice = _make_user(session, username="alice")

    followee, created = follow_user(session, alice, "alice")

    assert created is False
    assert followee.id == alice.id
    assert follower_count(session, alice.id) == 0
    assert _existing_follow(session, follower=alice, followed=alice) is None
