"""GET /auth/me names the signed-in account, so a screen can show and open its own profile."""

from collections.abc import Iterator
from uuid import uuid4

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.auth import me
from app.database import Base
from app.models import User


@pytest.fixture
def session() -> Iterator[Session]:
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        yield db


def test_me_returns_the_accounts_username(session: Session) -> None:
    user = User(
        id=str(uuid4()),
        email="rin@example.com",
        username="rin.sato",
        password_hash="hash",
        role="user",
        age_confirmed=True,
    )
    session.add(user)
    session.flush()

    result = me(user)

    assert result.username == "rin.sato"
    assert result.email == "rin@example.com"
