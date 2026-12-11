"""Unit tests for the logic behind POST and DELETE /photos (AC-020, AC-021, AC-022,
AC-025, AC-026).

Runs against an in-memory SQLite database, the same way tests/unit/test_account_service.py
does, exercising the service function directly: no HTTP, no migration history.
"""

from collections.abc import Iterator
from uuid import uuid4

import pytest
from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.database import Base
from app.errors import CAPTION_MAX_LENGTH, PHOTO_MAX_SIZE_MB
from app.models import Photo, User
from app.services import PROCESSING_PHOTO_STATUS, delete_photo, upload_photo


@pytest.fixture
def session() -> Iterator[Session]:
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        yield db


def _make_user(session: Session, *, username: str = "alice_pics") -> User:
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


def _make_photo(session: Session, *, owner: User, caption: str = "A photo") -> Photo:
    photo = Photo(
        id=str(uuid4()),
        user_id=owner.id,
        thumbnail_url="photo.jpg",
        caption=caption,
        status="ready",
    )
    session.add(photo)
    session.flush()
    return photo


def test_ac020_stores_a_valid_jpg_upload_and_queues_it_for_processing(session: Session) -> None:
    alice = _make_user(session)

    photo = upload_photo(
        session,
        alice,
        content=b"x" * (2 * 1024 * 1024),
        content_type="image/jpeg",
        filename="photo-alice-001.jpg",
        caption="Sunset at the beach",
    )

    assert photo.id
    assert photo.status == PROCESSING_PHOTO_STATUS
    assert photo.caption == "Sunset at the beach"
    assert photo.user_id == alice.id


def test_ac020_stores_a_valid_png_upload(session: Session) -> None:
    alice = _make_user(session)

    photo = upload_photo(
        session,
        alice,
        content=b"x" * 1024,
        content_type="image/png",
        filename="photo-alice-002.png",
        caption="A plain caption",
    )

    assert photo.status == PROCESSING_PHOTO_STATUS


def test_ac021_rejects_a_file_that_is_not_jpg_or_png(session: Session) -> None:
    alice = _make_user(session)

    with pytest.raises(HTTPException) as excinfo:
        upload_photo(
            session,
            alice,
            content=b"x" * 1024,
            content_type="application/pdf",
            filename="resume-alice.pdf",
            caption="Test upload",
        )

    assert excinfo.value.status_code == 400
    assert str(PHOTO_MAX_SIZE_MB) in str(excinfo.value.detail)


def test_ac021_rejects_a_file_over_the_size_limit(session: Session) -> None:
    alice = _make_user(session)
    oversized = b"x" * ((PHOTO_MAX_SIZE_MB + 1) * 1024 * 1024)

    with pytest.raises(HTTPException) as excinfo:
        upload_photo(
            session,
            alice,
            content=oversized,
            content_type="image/jpeg",
            filename="big-photo-alice.jpg",
            caption="Too big",
        )

    assert excinfo.value.status_code == 400
    assert str(PHOTO_MAX_SIZE_MB) in str(excinfo.value.detail)


def test_ac022_rejects_a_caption_longer_than_the_maximum(session: Session) -> None:
    alice = _make_user(session)
    overlong = "a" * (CAPTION_MAX_LENGTH + 1)

    with pytest.raises(HTTPException) as excinfo:
        upload_photo(
            session,
            alice,
            content=b"x" * (2 * 1024 * 1024),
            content_type="image/jpeg",
            filename="photo-alice-003.jpg",
            caption=overlong,
        )

    assert excinfo.value.status_code == 400
    assert str(CAPTION_MAX_LENGTH) in str(excinfo.value.detail)


def test_ac022_accepts_a_caption_at_the_maximum_length(session: Session) -> None:
    alice = _make_user(session)
    max_caption = "a" * CAPTION_MAX_LENGTH

    photo = upload_photo(
        session,
        alice,
        content=b"x" * 1024,
        content_type="image/png",
        filename="photo-alice-004.png",
        caption=max_caption,
    )

    assert photo.caption == max_caption


def test_ac025_owner_deletes_their_own_photo(session: Session) -> None:
    alice = _make_user(session, username="alice_pics")
    photo = _make_photo(session, owner=alice)

    delete_photo(session, alice, photo.id)

    assert session.get(Photo, photo.id) is None


def test_ac025_deleting_an_already_deleted_photo_is_not_found(session: Session) -> None:
    alice = _make_user(session, username="alice_pics")
    photo = _make_photo(session, owner=alice)
    delete_photo(session, alice, photo.id)

    with pytest.raises(HTTPException) as excinfo:
        delete_photo(session, alice, photo.id)

    assert excinfo.value.status_code == 404


def test_ac025_deleting_an_unknown_photo_id_is_not_found(session: Session) -> None:
    alice = _make_user(session, username="alice_pics")

    with pytest.raises(HTTPException) as excinfo:
        delete_photo(session, alice, str(uuid4()))

    assert excinfo.value.status_code == 404


def test_ac026_non_owner_cannot_delete_another_users_photo(session: Session) -> None:
    alice = _make_user(session, username="alice_pics")
    bob = _make_user(session, username="bob_pics")
    photo = _make_photo(session, owner=alice)

    with pytest.raises(HTTPException) as excinfo:
        delete_photo(session, bob, photo.id)

    assert excinfo.value.status_code == 403
    assert session.get(Photo, photo.id) is not None
