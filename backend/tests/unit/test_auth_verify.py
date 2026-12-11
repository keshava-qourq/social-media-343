"""Unit tests for the logic behind GET /auth/verify and POST /auth/verify/resend.

Runs against an in-memory SQLite database (app.database.Base.metadata.create_all), the
same way tests/unit/test_signup_service.py does, exercising the service functions
directly: no HTTP, no migration history.
"""

from collections.abc import Iterator
from datetime import UTC, datetime, timedelta
from uuid import uuid4

import pytest
from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.database import Base
from app.models import EmailToken, User
from app.services import (
    VERIFICATION_PURPOSE,
    _issue_verification_token,
    resend_verification_email,
    verify_email_token,
)


@pytest.fixture
def session() -> Iterator[Session]:
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        yield db


def _make_user(session: Session, *, email: str, verified: bool = False) -> User:
    user = User(
        id=str(uuid4()),
        email=email,
        username=email.split("@")[0],
        password_hash="hash",
        role="user",
        age_confirmed=True,
        email_verified=verified,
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
        purpose=VERIFICATION_PURPOSE,
        expires_at=datetime.now(UTC) + expires_delta,
        consumed_at=datetime.now(UTC) if consumed else None,
    )
    session.add(record)
    session.flush()
    return record


def test_ac004_valid_token_marks_email_verified(session: Session) -> None:
    user = _make_user(session, email="maria@example.com")
    _make_token(session, user, token="VALID-TOKEN-001", expires_delta=timedelta(hours=1))

    result = verify_email_token(session, "VALID-TOKEN-001")

    assert result.id == user.id
    assert result.email_verified is True


def test_ac004_rejects_a_missing_token(session: Session) -> None:
    with pytest.raises(HTTPException) as excinfo:
        verify_email_token(session, None)

    assert excinfo.value.status_code == 400


def test_ac004_rejects_an_unknown_token(session: Session) -> None:
    with pytest.raises(HTTPException) as excinfo:
        verify_email_token(session, "does-not-exist")

    assert excinfo.value.status_code == 400


def test_ac005_rejects_an_expired_token_and_leaves_email_unverified(session: Session) -> None:
    user = _make_user(session, email="lena@example.com")
    _make_token(session, user, token="EXPIRED-TOKEN-001", expires_delta=timedelta(hours=-1))

    with pytest.raises(HTTPException) as excinfo:
        verify_email_token(session, "EXPIRED-TOKEN-001")

    assert excinfo.value.status_code == 410
    session.refresh(user)
    assert user.email_verified is False


def test_ac005_rejects_an_already_used_token(session: Session) -> None:
    user = _make_user(session, email="omar@example.com", verified=True)
    _make_token(
        session, user, token="USED-TOKEN-001", expires_delta=timedelta(hours=1), consumed=True
    )

    with pytest.raises(HTTPException) as excinfo:
        verify_email_token(session, "USED-TOKEN-001")

    assert excinfo.value.status_code == 410


def test_ac005_resend_issues_a_fresh_token_for_an_unverified_account(
    session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    user = _make_user(session, email="lena@example.com")
    _make_token(session, user, token="EXPIRED-TOKEN-001", expires_delta=timedelta(hours=-1))

    sent: dict[str, str] = {}
    monkeypatch.setattr(
        "app.services.send_verification_email",
        lambda email, token: sent.update(email=email, token=token),
    )

    resend_verification_email(session, "lena@example.com")

    assert sent["email"] == "lena@example.com"
    assert sent["token"] != "EXPIRED-TOKEN-001"

    new_record = session.query(EmailToken).filter(EmailToken.token == sent["token"]).one()
    assert new_record.consumed_at is None


def test_resend_is_silent_for_an_unknown_email(
    session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    sent: dict[str, str] = {}
    monkeypatch.setattr(
        "app.services.send_verification_email",
        lambda email, token: sent.update(email=email, token=token),
    )

    resend_verification_email(session, "nobody@example.com")

    assert sent == {}


def test_resend_is_silent_for_an_already_verified_account(
    session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    _make_user(session, email="omar@example.com", verified=True)

    sent: dict[str, str] = {}
    monkeypatch.setattr(
        "app.services.send_verification_email",
        lambda email, token: sent.update(email=email, token=token),
    )

    resend_verification_email(session, "omar@example.com")

    assert sent == {}


def test_issuing_a_new_token_invalidates_the_previous_one(session: Session) -> None:
    user = _make_user(session, email="nina@example.com")
    first = _issue_verification_token(session, user)
    second = _issue_verification_token(session, user)

    assert first != second
    with pytest.raises(HTTPException) as excinfo:
        verify_email_token(session, first)
    assert excinfo.value.status_code == 410

    result = verify_email_token(session, second)
    assert result.email_verified is True
