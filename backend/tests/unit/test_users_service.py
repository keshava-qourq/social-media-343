"""Unit tests for the logic behind GET /search/users (AC-040, AC-041).

Runs against an in-memory SQLite database, the same way tests/unit/test_profile_service.py
does, exercising `search_users` directly: no HTTP, no migration history.
"""

from collections.abc import Iterator
from uuid import uuid4

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.database import Base
from app.models import User
from app.services import search_users


@pytest.fixture
def session() -> Iterator[Session]:
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        yield db


def _make_user(
    session: Session,
    *,
    username: str,
    name: str | None = None,
    is_banned: bool = False,
    is_deleted: bool = False,
) -> User:
    user = User(
        id=str(uuid4()),
        email=f"{username}@example.com",
        username=username,
        name=name,
        password_hash="hash",
        role="user",
        age_confirmed=True,
        email_verified=True,
        is_banned=is_banned,
        is_deleted=is_deleted,
    )
    session.add(user)
    session.flush()
    return user


def test_ac040_matches_a_term_against_the_username(session: Session) -> None:
    _make_user(session, username="alice_wonder", name="Alice Wonder")
    _make_user(session, username="bob_builder", name="Bob Builder")

    results = search_users(session, "alice")

    assert [user.username for user in results] == ["alice_wonder"]


def test_ac040_matches_a_term_against_the_name(session: Session) -> None:
    _make_user(session, username="alice_wonder", name="Alice Wonder")
    _make_user(session, username="bob_builder", name="Bob Builder")

    results = search_users(session, "Builder")

    assert [user.username for user in results] == ["bob_builder"]


def test_ac040_match_is_case_insensitive(session: Session) -> None:
    _make_user(session, username="alice_wonder", name="Alice Wonder")

    results = search_users(session, "ALICE")

    assert [user.username for user in results] == ["alice_wonder"]


def test_ac040_excludes_banned_users(session: Session) -> None:
    _make_user(session, username="dave_danger", name="Dave Danger", is_banned=True)

    results = search_users(session, "dave")

    assert results == []


def test_ac040_excludes_deleted_users(session: Session) -> None:
    _make_user(session, username="erin_ghost", name="Erin Ghost", is_deleted=True)

    results = search_users(session, "erin")

    assert results == []


def test_ac041_no_match_returns_an_empty_list(session: Session) -> None:
    _make_user(session, username="alice_wonder", name="Alice Wonder")

    results = search_users(session, "zzznotarealuser")

    assert results == []
