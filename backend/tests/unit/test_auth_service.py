"""Unit tests for app.auth's login/logout session logic (US-003).

Runs against an in-memory SQLite database (app.database.Base.metadata.create_all), not
the Postgres fixtures in tests/conftest.py, because this exercises the functions behind
POST /auth/login and POST /auth/logout directly, with no HTTP and no migration history.
"""

import secrets
from collections.abc import Iterator
from datetime import UTC, datetime, timedelta

import pytest
from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.auth import (
    USER_ROLE,
    authenticate_user,
    create_session,
    ensure_user,
    find_active_session,
    find_user,
    revoke_session,
)
from app.database import Base
from app.models import UserSession


@pytest.fixture
def session() -> Iterator[Session]:
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        yield db


def _make_user(session: Session, email: str = "dana@example.com", password: str = "Correct#123"):
    ensure_user(session, email=email, password=password, role=USER_ROLE)
    return find_user(session, email)


def test_ac006_correct_credentials_authenticate_the_user(session: Session) -> None:
    _make_user(session)

    user = authenticate_user(session, "dana@example.com", "Correct#123")

    assert user.email == "dana@example.com"


def test_ac006_login_issues_a_usable_session_token(session: Session) -> None:
    user = _make_user(session)

    token = create_session(session, user)

    record = find_active_session(session, token)
    assert record is not None
    assert record.user_id == user.id


def test_ac007_rejects_a_wrong_password_with_a_generic_error(session: Session) -> None:
    _make_user(session)

    with pytest.raises(HTTPException) as excinfo:
        authenticate_user(session, "dana@example.com", "WrongPass999")

    assert excinfo.value.status_code == 401


def test_ac007_unknown_email_fails_with_the_exact_same_error_as_a_wrong_password(
    session: Session,
) -> None:
    _make_user(session)

    with pytest.raises(HTTPException) as wrong_password:
        authenticate_user(session, "dana@example.com", "WrongPass999")
    with pytest.raises(HTTPException) as unknown_email:
        authenticate_user(session, "nodana@example.com", "Correct#123")

    assert wrong_password.value.status_code == unknown_email.value.status_code
    assert wrong_password.value.detail == unknown_email.value.detail


def test_ac007_rejects_a_banned_account(session: Session) -> None:
    user = _make_user(session)
    user.is_banned = True
    session.flush()

    with pytest.raises(HTTPException) as excinfo:
        authenticate_user(session, "dana@example.com", "Correct#123")

    assert excinfo.value.status_code == 403


def test_ac008_revoking_a_session_ends_it(session: Session) -> None:
    user = _make_user(session)
    token = create_session(session, user)

    revoke_session(session, token)

    assert find_active_session(session, token) is None


def test_ac008_revoking_an_already_revoked_session_is_rejected(session: Session) -> None:
    user = _make_user(session)
    token = create_session(session, user)
    revoke_session(session, token)

    with pytest.raises(HTTPException) as excinfo:
        revoke_session(session, token)

    assert excinfo.value.status_code == 401


def test_ac008_revoking_with_no_token_is_rejected(session: Session) -> None:
    with pytest.raises(HTTPException) as excinfo:
        revoke_session(session, None)

    assert excinfo.value.status_code == 401


def test_ac008_revoking_an_unknown_token_is_rejected(session: Session) -> None:
    with pytest.raises(HTTPException) as excinfo:
        revoke_session(session, secrets.token_urlsafe(32))

    assert excinfo.value.status_code == 401


def test_nfr002_an_expired_session_is_no_longer_active(session: Session) -> None:
    user = _make_user(session)
    token = secrets.token_urlsafe(32)
    session.add(
        UserSession(
            id="expired-session",
            user_id=user.id,
            token=token,
            expires_at=datetime.now(UTC) - timedelta(hours=1),
        )
    )
    session.flush()

    assert find_active_session(session, token) is None
