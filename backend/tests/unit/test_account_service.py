"""Unit tests for the logic behind DELETE /me (AC-014).

Runs against an in-memory SQLite database, the same way tests/unit/test_password_reset.py
does, exercising the service function directly: no HTTP, no migration history.
"""

from collections.abc import Iterator
from uuid import uuid4

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.auth import create_session, find_active_session, find_user, find_user_by_username
from app.database import Base
from app.models import User
from app.services import delete_account


@pytest.fixture
def session() -> Iterator[Session]:
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        yield db


def _make_user(
    session: Session, *, email: str = "ana@example.com", username: str = "ana_pics"
) -> User:
    user = User(
        id=str(uuid4()),
        email=email,
        username=username,
        password_hash="old-hash",
        role="user",
        age_confirmed=True,
        email_verified=True,
    )
    session.add(user)
    session.flush()
    return user


def test_ac014_deletion_clears_identifying_fields(session: Session) -> None:
    user = _make_user(session)
    old_email, old_username = user.email, user.username

    delete_account(session, user)

    session.refresh(user)
    assert user.email != old_email
    assert user.username != old_username
    assert user.password_hash != "old-hash"
    assert user.is_deleted is True
    assert user.deleted_at is not None


def test_ac014_deletion_revokes_active_sessions(session: Session) -> None:
    user = _make_user(session)
    token = create_session(session, user)

    delete_account(session, user)

    assert find_active_session(session, token) is None


def test_ac014_deleted_username_is_no_longer_taken(session: Session) -> None:
    user = _make_user(session, username="ana_pics")

    delete_account(session, user)

    session.refresh(user)
    assert find_user_by_username(session, "ana_pics") is None


def test_ac014_deleted_email_is_no_longer_registered(session: Session) -> None:
    user = _make_user(session, email="ana@example.com")

    delete_account(session, user)

    session.refresh(user)
    assert find_user(session, "ana@example.com") is None
