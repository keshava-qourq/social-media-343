"""Unit tests for the moderation service behind US-021 (AC-049, AC-050, AC-051):
listing open reports with their targets, and removing a reported photo or comment from
every public view while resolving its open reports.

Runs against an in-memory SQLite database, the same way tests/unit/test_reports_service.py
does, exercising the service functions directly: no HTTP, no migration history. Admin
enforcement itself (AC-051) is `require_admin` (app/auth.py), already covered by its own
tests; here the service functions are given no concept of "who is calling" at all, so
there is nothing admin-specific left to test below the route.
"""

from collections.abc import Iterator
from uuid import uuid4

import pytest
from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.database import Base
from app.models import Comment, Photo, Report, User
from app.services import list_open_reports, remove_moderated_content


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


def _make_report(
    session: Session,
    reporter: User,
    target_type: str,
    target_id: str,
    reason: str,
    status: str = "open",
) -> Report:
    report = Report(
        id=str(uuid4()),
        reporter_id=reporter.id,
        target_type=target_type,
        target_id=target_id,
        reason=reason,
        status=status,
    )
    session.add(report)
    session.flush()
    return report


def test_ac049_queue_lists_open_reports_for_photos_and_comments(session: Session) -> None:
    owner = _make_user(session)
    reporter = _make_user(session)
    photo = _make_photo(session, owner)
    comment = _make_comment(session, owner, photo)
    photo_report = _make_report(session, reporter, "photo", photo.id, "Inappropriate")
    comment_report = _make_report(session, reporter, "comment", comment.id, "Spam")

    entries = list_open_reports(session)

    ids = {entry.report.id for entry in entries}
    assert photo_report.id in ids
    assert comment_report.id in ids
    by_id = {entry.report.id: entry for entry in entries}
    assert by_id[photo_report.id].report.target_type == "photo"
    assert by_id[photo_report.id].report.target_id == photo.id
    assert by_id[photo_report.id].report.reason == "Inappropriate"
    assert by_id[photo_report.id].reporter_username == reporter.username


def test_ac049_queue_excludes_resolved_reports(session: Session) -> None:
    owner = _make_user(session)
    reporter = _make_user(session)
    photo = _make_photo(session, owner)
    _make_report(session, reporter, "photo", photo.id, "Spam", status="resolved")

    entries = list_open_reports(session)

    assert entries == []


def test_ac050_removing_a_photo_deletes_it_and_resolves_its_open_report(
    session: Session,
) -> None:
    owner = _make_user(session)
    reporter = _make_user(session)
    photo = _make_photo(session, owner)
    report = _make_report(session, reporter, "photo", photo.id, "Spam")

    resolved = remove_moderated_content(session, "photo", photo.id)

    assert resolved == 1
    assert session.get(Photo, photo.id) is None
    session.refresh(report)
    assert report.status == "resolved"


def test_ac050_removing_a_comment_deletes_it_and_resolves_its_open_report(
    session: Session,
) -> None:
    owner = _make_user(session)
    author = _make_user(session)
    reporter = _make_user(session)
    photo = _make_photo(session, owner)
    comment = _make_comment(session, author, photo)
    report = _make_report(session, reporter, "comment", comment.id, "Spam")

    resolved = remove_moderated_content(session, "comment", comment.id)

    assert resolved == 1
    assert session.get(Comment, comment.id) is None
    session.refresh(report)
    assert report.status == "resolved"


def test_ac050_removing_only_resolves_reports_for_that_exact_target(
    session: Session,
) -> None:
    owner = _make_user(session)
    reporter = _make_user(session)
    target_photo = _make_photo(session, owner)
    other_photo = _make_photo(session, owner)
    target_report = _make_report(session, reporter, "photo", target_photo.id, "Spam")
    other_report = _make_report(session, reporter, "photo", other_photo.id, "Spam")

    remove_moderated_content(session, "photo", target_photo.id)

    session.refresh(target_report)
    session.refresh(other_report)
    assert target_report.status == "resolved"
    assert other_report.status == "open"
    assert session.get(Photo, other_photo.id) is not None


def test_ac050_removing_a_nonexistent_photo_is_rejected(session: Session) -> None:
    with pytest.raises(HTTPException) as excinfo:
        remove_moderated_content(session, "photo", str(uuid4()))

    assert excinfo.value.status_code == 404


def test_ac050_removing_a_nonexistent_comment_is_rejected(session: Session) -> None:
    with pytest.raises(HTTPException) as excinfo:
        remove_moderated_content(session, "comment", str(uuid4()))

    assert excinfo.value.status_code == 404


def test_ac050_removing_an_unsupported_target_type_is_rejected(session: Session) -> None:
    with pytest.raises(HTTPException) as excinfo:
        remove_moderated_content(session, "profile", str(uuid4()))

    assert excinfo.value.status_code == 400
