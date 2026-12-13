"""Regression tests: a write must survive the end of its request, and the small bugs that
made login, photo delete, account delete and banned-owner content misbehave."""

import io
from collections.abc import Iterator
from datetime import UTC, datetime, timedelta
from uuid import uuid4

import pytest
from fastapi import HTTPException
from PIL import Image
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

import app.services as services
from app.auth import authenticate_user, hash_password
from app.database import Base
from app.models import Comment, Follow, Like, Notification, Photo, Report, User
from app.routers.follows import follow_user, unfollow_user
from app.routers.reports import create_report_route
from app.schemas import ReportRequest


@pytest.fixture
def factory() -> Iterator[sessionmaker[Session]]:
    """One in-memory database that every session of a test shares, so a second session
    shows what the first one really committed (a rollback loses the rest)."""
    engine = create_engine(
        "sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False}
    )
    Base.metadata.create_all(engine)
    yield sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
    engine.dispose()


def _user(session: Session, name: str, *, email: str | None = None) -> User:
    user = User(
        id=str(uuid4()),
        email=email or f"{name}@example.com",
        username=name,
        password_hash=hash_password("Aa1!aaaa"),
        role="user",
        age_confirmed=True,
    )
    session.add(user)
    session.flush()
    return user


def _photo(session: Session, owner: User, *, status: str = "ready") -> Photo:
    photo = Photo(id=str(uuid4()), user_id=owner.id, caption="x", status=status)
    session.add(photo)
    session.flush()
    return photo


def _jpeg() -> bytes:
    buffer = io.BytesIO()
    Image.new("RGB", (40, 30), "red").save(buffer, "JPEG")
    return buffer.getvalue()


def test_processing_result_is_committed_by_a_read(factory: sessionmaker[Session]) -> None:
    with factory() as setup:
        owner = _user(setup, "ana")
        photo = _photo(setup, owner, status="processing")
        photo.created_at = datetime.now(UTC) - timedelta(hours=1)
        photo_id = photo.id
        setup.commit()
    services._PENDING_PHOTO_CONTENT[photo_id] = _jpeg()

    with factory() as reader:  # a read route: nothing commits it, the session just closes
        services.get_photo(reader, photo_id)

    with factory() as check:
        stored = check.get(Photo, photo_id)
        assert stored.status == "ready"
        assert stored.thumbnail_url and stored.display_url


def test_a_failed_processing_keeps_the_bytes_and_does_not_break_the_read(
    factory: sessionmaker[Session], monkeypatch: pytest.MonkeyPatch
) -> None:
    with factory() as setup:
        owner = _user(setup, "ana")
        photo = _photo(setup, owner, status="processing")
        photo.created_at = datetime.now(UTC) - timedelta(hours=1)
        photo_id = photo.id
        setup.commit()
    services._PENDING_PHOTO_CONTENT[photo_id] = _jpeg()

    def boom(*_args: object) -> None:
        raise RuntimeError("storage down")

    monkeypatch.setattr(services, "process_photo_image", boom)
    with factory() as reader:
        assert services.get_photo(reader, photo_id).status == "processing"
    assert photo_id in services._PENDING_PHOTO_CONTENT
    services._PENDING_PHOTO_CONTENT.pop(photo_id, None)


def test_follow_and_unfollow_are_saved(factory: sessionmaker[Session]) -> None:
    with factory() as setup:
        me = _user(setup, "me")
        _user(setup, "bo")
        setup.commit()
        me_id = me.id

    with factory() as request:
        me = request.get(User, me_id)
        follow_user("bo", me, request)
    with factory() as check:
        assert len(check.scalars(select(Follow)).all()) == 1

    with factory() as request:
        me = request.get(User, me_id)
        unfollow_user("bo", me, request)
    with factory() as check:
        assert check.scalars(select(Follow)).all() == []


def test_a_report_is_saved(factory: sessionmaker[Session]) -> None:
    with factory() as setup:
        reporter = _user(setup, "rep")
        photo = _photo(setup, _user(setup, "owner"))
        setup.commit()
        reporter_id, photo_id = reporter.id, photo.id

    with factory() as request:
        reporter = request.get(User, reporter_id)
        body = ReportRequest(target_type="photo", target_id=photo_id, reason="spam")
        create_report_route(body, reporter, request)
    with factory() as check:
        assert len(check.scalars(select(Report)).all()) == 1


def test_login_ignores_the_case_of_the_email(factory: sessionmaker[Session]) -> None:
    with factory() as session:
        _user(session, "bob", email="bob@example.com")
        assert authenticate_user(session, "Bob@Example.com", "Aa1!aaaa").username == "bob"


def test_deleting_a_photo_removes_its_likes_comments_and_notifications(
    factory: sessionmaker[Session],
) -> None:
    with factory() as session:
        owner = _user(session, "own")
        fan = _user(session, "fan")
        photo = _photo(session, owner)
        session.add_all(
            [
                Like(id=str(uuid4()), photo_id=photo.id, user_id=fan.id),
                Comment(id=str(uuid4()), photo_id=photo.id, user_id=fan.id, body="hi"),
                Notification(
                    id=str(uuid4()),
                    user_id=owner.id,
                    type="like",
                    actor_id=fan.id,
                    photo_id=photo.id,
                ),
                Report(
                    id=str(uuid4()),
                    reporter_id=fan.id,
                    target_type="photo",
                    target_id=photo.id,
                    status="open",
                ),
            ]
        )
        session.flush()

        services.delete_photo(session, owner, photo.id)

        assert session.get(Photo, photo.id) is None
        assert session.scalars(select(Like)).all() == []
        assert session.scalars(select(Comment)).all() == []
        assert session.scalars(select(Notification)).all() == []
        assert session.scalars(select(Report)).one().status == "resolved"


def test_deleting_an_account_removes_its_photos_follows_and_profile(
    factory: sessionmaker[Session],
) -> None:
    with factory() as session:
        leaver = _user(session, "leaver")
        other = _user(session, "other")
        leaver.bio = "about me"
        photo = _photo(session, leaver)
        session.add(Follow(id=str(uuid4()), follower_id=other.id, followed_id=leaver.id))
        session.flush()

        services.delete_account(session, leaver)

        assert session.get(Photo, photo.id) is None
        assert session.scalars(select(Follow)).all() == []
        assert leaver.bio is None
        assert leaver.is_deleted is True


def test_a_banned_owners_photos_leave_the_feed_and_cannot_be_opened(
    factory: sessionmaker[Session],
) -> None:
    with factory() as session:
        viewer = _user(session, "viewer")
        owner = _user(session, "owner")
        photo = _photo(session, owner)
        session.add(Follow(id=str(uuid4()), follower_id=viewer.id, followed_id=owner.id))
        session.flush()
        assert len(services.get_feed_page(session, viewer, cursor=None, limit=20)[0]) == 1

        owner.is_banned = True
        session.flush()

        assert services.get_feed_page(session, viewer, cursor=None, limit=20)[0] == []
        for call in (
            lambda: services.get_photo(session, photo.id),
            lambda: services.like_photo(session, viewer, photo.id),
            lambda: services.list_comments(session, photo.id),
            lambda: services.add_comment(session, viewer, photo.id, "hello"),
        ):
            with pytest.raises(HTTPException) as caught:
                call()
            assert caught.value.status_code == 404
