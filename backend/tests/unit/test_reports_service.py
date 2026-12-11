"""Unit tests for the reports service behind US-020 (AC-047, AC-048): recording a
report of a photo or comment, optionally with a reason, and rejecting a duplicate
report of the same target by the same user.

Runs against an in-memory SQLite database, the same way tests/unit/test_comments_service.py
does, exercising the service function directly: no HTTP, no migration history.
"""

from collections.abc import Iterator
from uuid import uuid4

import pytest
from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.database import Base
from app.models import Comment, Photo, User
from app.services import create_report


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


def _make_photo(session: Session, owner: User) -> Photo:
    photo = Photo(
        id=str(uuid4()),
        user_id=owner.id,
        thumbnail_url=None,
        display_url=None,
        caption="a caption",
        status="ready",
    )
    session.add(photo)
    session.flush()
    return photo


def _make_comment(session: Session, author: User, photo: Photo) -> Comment:
    comment = Comment(id=str(uuid4()), photo_id=photo.id, user_id=author.id, body="hi")
    session.add(comment)
    session.flush()
    return comment


def test_ac047_reporting_a_photo_with_a_reason_is_recorded(session: Session) -> None:
    owner = _make_user(session)
    reporter = _make_user(session)
    photo = _make_photo(session, owner)

    report = create_report(session, reporter, "photo", photo.id, "Inappropriate nudity")

    assert report.target_type == "photo"
    assert report.target_id == photo.id
    assert report.reason == "Inappropriate nudity"
    assert report.status == "open"
    assert report.reporter_id == reporter.id


def test_ac047_reporting_a_photo_without_a_reason_is_recorded(session: Session) -> None:
    owner = _make_user(session)
    reporter = _make_user(session)
    photo = _make_photo(session, owner)

    report = create_report(session, reporter, "photo", photo.id, None)

    assert report.reason is None
    assert report.status == "open"


def test_ac047_reporting_a_comment_with_a_reason_is_recorded(session: Session) -> None:
    owner = _make_user(session)
    author = _make_user(session)
    reporter = _make_user(session)
    photo = _make_photo(session, owner)
    comment = _make_comment(session, author, photo)

    report = create_report(session, reporter, "comment", comment.id, "Harassment")

    assert report.target_type == "comment"
    assert report.target_id == comment.id
    assert report.reason == "Harassment"


def test_ac047_reporting_a_nonexistent_photo_is_rejected(session: Session) -> None:
    reporter = _make_user(session)

    with pytest.raises(HTTPException) as excinfo:
        create_report(session, reporter, "photo", str(uuid4()), "Spam")

    assert excinfo.value.status_code == 404


def test_ac047_reporting_a_nonexistent_comment_is_rejected(session: Session) -> None:
    reporter = _make_user(session)

    with pytest.raises(HTTPException) as excinfo:
        create_report(session, reporter, "comment", str(uuid4()), "Spam")

    assert excinfo.value.status_code == 404


def test_ac048_reporting_the_same_photo_twice_is_rejected_as_a_duplicate(
    session: Session,
) -> None:
    owner = _make_user(session)
    reporter = _make_user(session)
    photo = _make_photo(session, owner)

    create_report(session, reporter, "photo", photo.id, "Spam")

    with pytest.raises(HTTPException) as excinfo:
        create_report(session, reporter, "photo", photo.id, "Spam again")

    assert excinfo.value.status_code == 409
    assert "already_reported" in str(excinfo.value.detail)


def test_ac048_different_users_can_each_report_the_same_photo(session: Session) -> None:
    owner = _make_user(session)
    first_reporter = _make_user(session)
    second_reporter = _make_user(session)
    photo = _make_photo(session, owner)

    create_report(session, first_reporter, "photo", photo.id, "Spam")
    report = create_report(session, second_reporter, "photo", photo.id, "Also spam")

    assert report.reporter_id == second_reporter.id
