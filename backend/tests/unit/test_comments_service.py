"""Unit tests for the comments service behind US-016 (AC-037, AC-038, AC-039):
validation of the length rule, the flat (non-threaded) list, and the ownership rule
for deletion.

Runs against an in-memory SQLite database, the same way tests/unit/test_photos_service.py
does, exercising the service function directly: no HTTP, no migration history.
"""

from collections.abc import Iterator
from uuid import uuid4

import pytest
from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.database import Base
from app.errors import COMMENT_MAX_LENGTH
from app.models import Comment, Photo, User
from app.services import add_comment, delete_comment, list_comments


@pytest.fixture
def session() -> Iterator[Session]:
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        yield db


def _make_user(session: Session) -> User:
    user = User(
        id=str(uuid4()),
        email=f"{uuid4().hex[:8]}@example.com",
        username=f"user-{uuid4().hex[:8]}",
        password_hash="hash",
        role="user",
        age_confirmed=True,
    )
    session.add(user)
    session.flush()
    return user


def _make_photo(session: Session, user: User) -> Photo:
    photo = Photo(
        id=str(uuid4()),
        user_id=user.id,
        thumbnail_url=None,
        display_url=None,
        caption="a caption",
        status="ready",
    )
    session.add(photo)
    session.flush()
    return photo


def test_ac037_a_comment_within_the_length_limit_is_stored_and_attributed(
    session: Session,
) -> None:
    owner = _make_user(session)
    author = _make_user(session)
    photo = _make_photo(session, owner)

    new_comment = add_comment(session, author, photo.id, "Great shot!")

    assert new_comment.body == "Great shot!"
    assert new_comment.user_id == author.id
    entries = list_comments(session, photo.id)
    assert len(entries) == 1
    assert entries[0].comment.body == "Great shot!"
    assert entries[0].author_username == author.username


def test_ac037_the_list_is_flat_and_in_posting_order(session: Session) -> None:
    owner = _make_user(session)
    author = _make_user(session)
    photo = _make_photo(session, owner)

    add_comment(session, author, photo.id, "first")
    add_comment(session, author, photo.id, "second")

    entries = list_comments(session, photo.id)
    assert [entry.comment.body for entry in entries] == ["first", "second"]


def test_ac037_listing_comments_on_a_nonexistent_photo_is_rejected(session: Session) -> None:
    with pytest.raises(HTTPException) as excinfo:
        list_comments(session, str(uuid4()))

    assert excinfo.value.status_code == 404


def test_ac038_a_comment_longer_than_the_limit_is_rejected(session: Session) -> None:
    owner = _make_user(session)
    author = _make_user(session)
    photo = _make_photo(session, owner)
    too_long = "a" * (COMMENT_MAX_LENGTH + 1)

    with pytest.raises(HTTPException) as excinfo:
        add_comment(session, author, photo.id, too_long)

    assert excinfo.value.status_code == 422
    assert list_comments(session, photo.id) == []


def test_ac038_an_empty_comment_is_rejected(session: Session) -> None:
    owner = _make_user(session)
    author = _make_user(session)
    photo = _make_photo(session, owner)

    with pytest.raises(HTTPException) as excinfo:
        add_comment(session, author, photo.id, "")

    assert excinfo.value.status_code == 422
    assert list_comments(session, photo.id) == []


def test_ac038_a_whitespace_only_comment_is_rejected(session: Session) -> None:
    owner = _make_user(session)
    author = _make_user(session)
    photo = _make_photo(session, owner)

    with pytest.raises(HTTPException) as excinfo:
        add_comment(session, author, photo.id, "   ")

    assert excinfo.value.status_code == 422


def test_ac038_commenting_on_a_nonexistent_photo_is_rejected(session: Session) -> None:
    author = _make_user(session)

    with pytest.raises(HTTPException) as excinfo:
        add_comment(session, author, str(uuid4()), "hello")

    assert excinfo.value.status_code == 404


def test_ac039_the_author_can_delete_their_own_comment(session: Session) -> None:
    owner = _make_user(session)
    author = _make_user(session)
    photo = _make_photo(session, owner)
    new_comment = add_comment(session, author, photo.id, "Nice!")

    delete_comment(session, author, new_comment.id)

    assert list_comments(session, photo.id) == []


def test_ac039_the_photo_owner_can_delete_someone_elses_comment(session: Session) -> None:
    owner = _make_user(session)
    author = _make_user(session)
    photo = _make_photo(session, owner)
    new_comment = add_comment(session, author, photo.id, "Cool pic")

    delete_comment(session, owner, new_comment.id)

    assert list_comments(session, photo.id) == []


def test_ac039_a_stranger_cannot_delete_the_comment(session: Session) -> None:
    owner = _make_user(session)
    author = _make_user(session)
    stranger = _make_user(session)
    photo = _make_photo(session, owner)
    new_comment = add_comment(session, author, photo.id, "Great shot")

    with pytest.raises(HTTPException) as excinfo:
        delete_comment(session, stranger, new_comment.id)

    assert excinfo.value.status_code == 403
    assert len(list_comments(session, photo.id)) == 1


def test_ac039_deleting_a_nonexistent_comment_is_rejected(session: Session) -> None:
    user = _make_user(session)

    with pytest.raises(HTTPException) as excinfo:
        delete_comment(session, user, str(uuid4()))

    assert excinfo.value.status_code == 404


def test_comment_model_round_trips(session: Session) -> None:
    owner = _make_user(session)
    author = _make_user(session)
    photo = _make_photo(session, owner)
    comment = Comment(id=str(uuid4()), photo_id=photo.id, user_id=author.id, body="hi")
    session.add(comment)
    session.flush()

    fetched = session.get(Comment, comment.id)
    assert fetched is not None
    assert fetched.body == "hi"
