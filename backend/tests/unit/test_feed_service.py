"""Unit tests for the logic behind GET /feed (AC-030, AC-031).

Runs against an in-memory SQLite database, the same way
tests/unit/test_follows_service.py does, exercising the service function directly: no
HTTP, no migration history.
"""

from collections.abc import Iterator
from datetime import UTC, datetime, timedelta
from uuid import uuid4

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.database import Base
from app.models import Comment, Follow, Like, Photo, User
from app.services import (
    DEFAULT_FEED_PAGE_SIZE,
    PROCESSING_PHOTO_STATUS,
    get_feed_page,
)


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


def _follow(session: Session, *, follower: User, followed: User) -> None:
    session.add(Follow(id=str(uuid4()), follower_id=follower.id, followed_id=followed.id))
    session.flush()


def _make_photo(
    session: Session,
    *,
    author: User,
    caption: str = "",
    created_at: datetime,
    status: str = "ready",
) -> Photo:
    photo = Photo(
        id=str(uuid4()),
        user_id=author.id,
        thumbnail_url=None,
        caption=caption,
        status=status,
        created_at=created_at,
    )
    session.add(photo)
    session.flush()
    return photo


def _like(session: Session, *, photo: Photo, user: User) -> None:
    session.add(Like(id=str(uuid4()), photo_id=photo.id, user_id=user.id))
    session.flush()


def _comment(session: Session, *, photo: Photo, user: User, body: str = "nice") -> None:
    session.add(Comment(id=str(uuid4()), photo_id=photo.id, user_id=user.id, body=body))
    session.flush()


def test_ac030_feed_orders_followed_users_photos_newest_first(session: Session) -> None:
    alice = _make_user(session, username="alice")
    bob = _make_user(session, username="bob")
    carol = _make_user(session, username="carol")
    _follow(session, follower=alice, followed=bob)
    _follow(session, follower=alice, followed=carol)
    base = datetime(2026, 12, 10, 9, 0, tzinfo=UTC)
    older = _make_photo(session, author=bob, caption="Sunset walk", created_at=base)
    newer = _make_photo(
        session, author=carol, caption="Morning coffee", created_at=base + timedelta(hours=1)
    )

    entries, next_cursor = get_feed_page(session, alice, cursor=None)

    assert [e.photo.id for e in entries] == [newer.id, older.id]
    assert next_cursor is None


def test_ac030_feed_entries_carry_caption_like_count_and_comment_count(session: Session) -> None:
    alice = _make_user(session, username="alice")
    bob = _make_user(session, username="bob")
    carol = _make_user(session, username="carol")
    _follow(session, follower=alice, followed=bob)
    photo = _make_photo(session, author=bob, caption="Sunset walk", created_at=datetime.now(UTC))
    _like(session, photo=photo, user=alice)
    _like(session, photo=photo, user=carol)
    _comment(session, photo=photo, user=carol)

    entries, _ = get_feed_page(session, alice, cursor=None)

    assert len(entries) == 1
    entry = entries[0]
    assert entry.author_username == "bob"
    assert entry.photo.caption == "Sunset walk"
    assert entry.like_count == 2
    assert entry.comment_count == 1


def test_ac030_feed_excludes_photos_from_users_not_followed(session: Session) -> None:
    alice = _make_user(session, username="alice")
    bob = _make_user(session, username="bob")
    carol = _make_user(session, username="carol")
    _follow(session, follower=alice, followed=bob)
    included = _make_photo(session, author=bob, caption="City lights", created_at=datetime.now(UTC))
    _make_photo(session, author=carol, caption="Beach day", created_at=datetime.now(UTC))

    entries, _ = get_feed_page(session, alice, cursor=None)

    assert [e.photo.id for e in entries] == [included.id]


def test_ac030_feed_excludes_photos_still_processing(session: Session) -> None:
    alice = _make_user(session, username="alice")
    bob = _make_user(session, username="bob")
    _follow(session, follower=alice, followed=bob)
    _make_photo(
        session,
        author=bob,
        caption="not ready yet",
        created_at=datetime.now(UTC),
        status=PROCESSING_PHOTO_STATUS,
    )

    entries, _ = get_feed_page(session, alice, cursor=None)

    assert entries == []


def test_ac030_feed_pagination_returns_a_cursor_when_more_photos_remain(session: Session) -> None:
    alice = _make_user(session, username="alice")
    bob = _make_user(session, username="bob")
    _follow(session, follower=alice, followed=bob)
    base = datetime(2026, 12, 10, 9, 0, tzinfo=UTC)
    photos = [
        _make_photo(
            session, author=bob, caption=f"photo {i}", created_at=base + timedelta(minutes=i)
        )
        for i in range(3)
    ]
    newest, middle, oldest = photos[2], photos[1], photos[0]

    first_page, next_cursor = get_feed_page(session, alice, cursor=None, limit=2)

    assert [e.photo.id for e in first_page] == [newest.id, middle.id]
    assert next_cursor == middle.id

    second_page, next_cursor_2 = get_feed_page(session, alice, cursor=next_cursor, limit=2)

    assert [e.photo.id for e in second_page] == [oldest.id]
    assert next_cursor_2 is None


def test_ac031_feed_is_empty_when_following_no_one(session: Session) -> None:
    dana = _make_user(session, username="dana")

    entries, next_cursor = get_feed_page(session, dana, cursor=None)

    assert entries == []
    assert next_cursor is None


def test_ac031_feed_is_empty_when_followed_users_have_no_photos(session: Session) -> None:
    dana = _make_user(session, username="dana")
    eve = _make_user(session, username="eve")
    _follow(session, follower=dana, followed=eve)

    entries, _ = get_feed_page(session, dana, cursor=None)

    assert entries == []


def test_ac030_default_feed_page_size_is_used_when_no_limit_given(session: Session) -> None:
    alice = _make_user(session, username="alice")
    bob = _make_user(session, username="bob")
    _follow(session, follower=alice, followed=bob)
    base = datetime(2026, 12, 10, 9, 0, tzinfo=UTC)
    for i in range(DEFAULT_FEED_PAGE_SIZE + 5):
        _make_photo(
            session, author=bob, caption=f"photo {i}", created_at=base + timedelta(minutes=i)
        )

    entries, next_cursor = get_feed_page(session, alice, cursor=None)

    assert len(entries) == DEFAULT_FEED_PAGE_SIZE
    assert next_cursor is not None
