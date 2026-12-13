"""GET /photos/{id} names the photo's owner, so the detail screen can show who posted it
and offer the delete action only to that person."""

from collections.abc import Iterator
from uuid import uuid4

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.database import Base
from app.models import Photo, User
from app.routers.photos import get_photo


@pytest.fixture
def session() -> Iterator[Session]:
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        yield db


def test_photo_detail_returns_the_owners_username(session: Session) -> None:
    owner = User(
        id=str(uuid4()),
        email="rin@example.com",
        username="rin.sato",
        password_hash="hash",
        role="user",
        age_confirmed=True,
    )
    photo = Photo(id=str(uuid4()), user_id=owner.id, caption="Harbour fog", status="ready")
    session.add_all([owner, photo])
    session.flush()

    result = get_photo(photo.id, None, session)

    assert result.author_username == "rin.sato"
    assert result.model_dump(by_alias=True)["authorUsername"] == "rin.sato"
