"""Unit tests for the logic behind POST /auth/password/forgot and POST
/auth/password/reset.

Runs against an in-memory SQLite database (app.database.Base.metadata.create_all), the
same way tests/unit/test_auth_verify.py does, exercising the service functions
directly: no HTTP, no migration history.
"""

from collections.abc import Iterator
from datetime import UTC, datetime, timedelta
from uuid import uuid4

import pytest
from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.auth import create_session, find_active_session, verify_password
from app.database import Base
from app.models import EmailToken, User, UserSession
from app.services import (
    RESET_PURPOSE,
    _issue_reset_token,
    request_password_reset,
    reset_password_with_token,
)


@pytest.fixture
def session() -> Iterator[Session]:
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        yield db


def _make_user(session: Session, *, email: str, password_hash: str = "hash") -> User:
    user = User(
        id=str(uuid4()),
        email=email,
        username=email.split("@")[0],
        password_hash=password_hash,
        role="user",
        age_confirmed=True,
        email_verified=True,
    )
    session.add(user)
    session.flush()
    return user


def _make_token(
    session: Session,
    user: User,
    *,
    token: str,
    expires_delta: timedelta,
    consumed: bool = False,
) -> EmailToken:
    record = EmailToken(
        id=str(uuid4()),
        user_id=user.id,
        token=token,
        purpose=RESET_PURPOSE,
        expires_at=datetime.now(UTC) + expires_delta,
        consumed_at=datetime.now(UTC) if consumed else None,
    )
    session.add(record)
    session.flush()
    return record


def test_ac009_requesting_a_reset_issues_a_token_and_sends_an_email(
    session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    user = _make_user(session, email="alice@example.com")

    sent: dict[str, str] = {}
    monkeypatch.setattr(
        "app.services.send_reset_email",
        lambda email, token: sent.update(email=email, token=token),
    )

    request_password_reset(session, "alice@example.com")

    assert sent["email"] == "alice@example.com"
    record = session.query(EmailToken).filter(EmailToken.token == sent["token"]).one()
    assert record.user_id == user.id
    assert record.consumed_at is None


def test_ac009_requesting_a_reset_is_silent_for_an_unknown_email(
    session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    sent: dict[str, str] = {}
    monkeypatch.setattr(
        "app.services.send_reset_email",
        lambda email, token: sent.update(email=email, token=token),
    )

    request_password_reset(session, "nobody@example.com")

    assert sent == {}
    assert session.query(EmailToken).count() == 0


def test_ac009_a_valid_token_revokes_prior_sessions_on_completion(session: Session) -> None:
    user = _make_user(session, email="bob@example.com")
    token_a = create_session(session, user)
    reset_token = _issue_reset_token(session, user)

    reset_password_with_token(session, reset_token, "NewPass!2028")

    assert find_active_session(session, token_a) is None


def test_ac010_valid_token_updates_the_stored_password_hash(session: Session) -> None:
    user = _make_user(session, email="alice@example.com", password_hash="old-hash")
    token = _issue_reset_token(session, user)

    reset_password_with_token(session, token, "NewPass!2027")

    session.refresh(user)
    assert user.password_hash != "old-hash"
    assert verify_password("NewPass!2027", user.password_hash)


def test_ac010_valid_token_marks_the_token_used(session: Session) -> None:
    user = _make_user(session, email="alice@example.com")
    token = _issue_reset_token(session, user)

    reset_password_with_token(session, token, "NewPass!2027")

    record = session.query(EmailToken).filter(EmailToken.token == token).one()
    assert record.consumed_at is not None


def test_ac011_rejects_a_missing_token(session: Session) -> None:
    with pytest.raises(HTTPException) as excinfo:
        reset_password_with_token(session, None, "NewPass!2027")

    assert excinfo.value.status_code == 400


def test_ac011_rejects_an_unknown_token(session: Session) -> None:
    with pytest.raises(HTTPException) as excinfo:
        reset_password_with_token(session, "does-not-exist", "NewPass!2027")

    assert excinfo.value.status_code == 400


def test_ac011_rejects_an_expired_token_and_leaves_password_unchanged(session: Session) -> None:
    user = _make_user(session, email="dave@example.com", password_hash="old-hash")
    _make_token(session, user, token="EXPIRED-TOKEN-007", expires_delta=timedelta(hours=-1))

    with pytest.raises(HTTPException) as excinfo:
        reset_password_with_token(session, "EXPIRED-TOKEN-007", "NewPass!2030")

    assert excinfo.value.status_code == 410
    session.refresh(user)
    assert user.password_hash == "old-hash"


def test_ac011_rejects_an_already_used_token(session: Session) -> None:
    user = _make_user(session, email="alice@example.com", password_hash="old-hash")
    _make_token(
        session, user, token="USED-TOKEN-001", expires_delta=timedelta(hours=1), consumed=True
    )

    with pytest.raises(HTTPException) as excinfo:
        reset_password_with_token(session, "USED-TOKEN-001", "AnotherPass!2031")

    assert excinfo.value.status_code == 410
    session.refresh(user)
    assert user.password_hash == "old-hash"


def test_issuing_a_new_reset_token_invalidates_the_previous_one(session: Session) -> None:
    user = _make_user(session, email="nina@example.com")
    first = _issue_reset_token(session, user)
    second = _issue_reset_token(session, user)

    assert first != second
    with pytest.raises(HTTPException) as excinfo:
        reset_password_with_token(session, first, "NewPass!2027")
    assert excinfo.value.status_code == 410

    reset_password_with_token(session, second, "NewPass!2027")
    session.refresh(user)
    assert verify_password("NewPass!2027", user.password_hash)


def test_ac009_reset_does_not_revoke_sessions_before_completion(session: Session) -> None:
    user = _make_user(session, email="alice@example.com")
    token_a = create_session(session, user)

    request_password_reset(session, "alice@example.com")

    active = find_active_session(session, token_a)
    assert active is not None
    assert isinstance(active, UserSession)
