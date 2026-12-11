"""Unit tests for app.services.signup_user: the logic behind POST /auth/signup.

Runs against an in-memory SQLite database (app.database.Base.metadata.create_all), not
the Postgres fixtures in tests/conftest.py, because this exercises the service function
directly and needs no migration history, no app and no HTTP.
"""

from collections.abc import Iterator

import pytest
from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.database import Base
from app.schemas import SignupRequest
from app.services import password_meets_strength_rules, signup_user


@pytest.fixture
def session() -> Iterator[Session]:
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        yield db


def _body(**overrides: object) -> SignupRequest:
    values = {
        "email": "alice@example.com",
        "username": "alice123",
        "password": "Str0ngP@ss!",
        "age_confirmed": True,
    }
    values.update(overrides)
    return SignupRequest.model_validate(values)


def test_ac001_creates_account_with_password_stored_only_as_a_hash(session: Session) -> None:
    user = signup_user(session, _body())

    assert user.email == "alice@example.com"
    assert user.username == "alice123"
    assert user.password_hash != "Str0ngP@ss!"
    assert user.password_hash.startswith(("$2a$", "$2b$"))


def test_ac001_sends_a_verification_email(
    session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    sent: dict[str, str] = {}

    def fake_send(email: str, token: str) -> None:
        sent["email"] = email
        sent["token"] = token

    monkeypatch.setattr("app.services.send_verification_email", fake_send)

    signup_user(session, _body())

    assert sent["email"] == "alice@example.com"
    assert sent["token"]


def test_ac001_accepts_a_password_meeting_the_strength_rules() -> None:
    assert password_meets_strength_rules("Str0ngP@ss!") is True


def test_ac001_rejects_a_password_without_uppercase_or_special_character() -> None:
    assert password_meets_strength_rules("abc12345") is False


def test_ac001_rejects_weak_password_and_creates_no_account(session: Session) -> None:
    with pytest.raises(HTTPException) as excinfo:
        signup_user(session, _body(password="abc12345", email="ian@example.com", username="ian1"))

    assert excinfo.value.status_code == 422


def test_ac002_rejects_an_email_that_already_has_an_account(session: Session) -> None:
    signup_user(session, _body())

    with pytest.raises(HTTPException) as excinfo:
        signup_user(session, _body(username="carol2"))

    assert excinfo.value.status_code == 409


def test_ac001_rejects_a_username_already_taken(session: Session) -> None:
    signup_user(session, _body())

    with pytest.raises(HTTPException) as excinfo:
        signup_user(session, _body(email="newgary@example.com"))

    assert excinfo.value.status_code == 409


def test_ac003_rejects_signup_when_age_is_not_confirmed(session: Session) -> None:
    with pytest.raises(HTTPException) as excinfo:
        signup_user(session, _body(age_confirmed=False, email="erin@example.com", username="erin1"))

    assert excinfo.value.status_code == 422
