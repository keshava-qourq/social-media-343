"""Unit tests for the server-side image processing behind POST /photos (AC-023,
AC-024): generating a display-sized version and a thumbnail from the uploaded file,
storing both in S3 using the configured credentials, and leaving a corrupted file
without either version.

Runs against an in-memory SQLite database, the same way tests/unit/test_feed_service.py
does, exercising the service function directly: no HTTP, no migration history.
"""

import io
from collections.abc import Iterator
from uuid import uuid4

import pytest
from PIL import Image
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.database import Base
from app.models import Photo, User
from app.services import (
    DISPLAY_MAX_DIMENSION,
    FAILED_PHOTO_STATUS,
    PROCESSING_PHOTO_STATUS,
    READY_PHOTO_STATUS,
    THUMBNAIL_MAX_DIMENSION,
    _resize_image,
    process_photo_image,
)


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


def _make_photo(session: Session, user: User) -> Photo:
    photo = Photo(
        id=str(uuid4()),
        user_id=user.id,
        thumbnail_url=None,
        display_url=None,
        caption="a caption",
        status=PROCESSING_PHOTO_STATUS,
    )
    session.add(photo)
    session.flush()
    return photo


def _real_jpeg_bytes(*, width: int, height: int) -> bytes:
    """A real, decodable JPEG of `width` x `height`, unlike the raw byte strings
    tests/integration/test_us009_photo_upload.py builds, which only look like a JPG to
    the upload's format/size check, not to an actual image decoder."""
    image = Image.new("RGB", (width, height), color=(120, 180, 90))
    buffer = io.BytesIO()
    image.save(buffer, format="JPEG")
    return buffer.getvalue()


def test_ac023_generates_a_display_and_a_thumbnail_version(session: Session) -> None:
    user = _make_user(session)
    photo = _make_photo(session, user)
    content = _real_jpeg_bytes(width=2000, height=1500)

    process_photo_image(session, photo, content)

    assert photo.status == READY_PHOTO_STATUS
    assert photo.display_url
    assert photo.thumbnail_url
    assert photo.display_url != photo.thumbnail_url


def test_ac023_display_and_thumbnail_are_scaled_to_their_own_max_dimension() -> None:
    content = _real_jpeg_bytes(width=4000, height=2000)

    display_bytes = _resize_image(content, DISPLAY_MAX_DIMENSION)
    thumbnail_bytes = _resize_image(content, THUMBNAIL_MAX_DIMENSION)

    display = Image.open(io.BytesIO(display_bytes))
    thumbnail = Image.open(io.BytesIO(thumbnail_bytes))
    assert max(display.size) <= DISPLAY_MAX_DIMENSION
    assert max(thumbnail.size) <= THUMBNAIL_MAX_DIMENSION
    assert max(thumbnail.size) < max(display.size)


def test_ac023_an_image_already_smaller_than_the_limit_is_never_upscaled() -> None:
    content = _real_jpeg_bytes(width=100, height=80)

    resized = Image.open(io.BytesIO(_resize_image(content, DISPLAY_MAX_DIMENSION)))

    assert resized.size == (100, 80)


def test_ac023_uses_the_configured_s3_bucket_and_credentials(
    session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    user = _make_user(session)
    photo = _make_photo(session, user)
    content = _real_jpeg_bytes(width=800, height=600)

    monkeypatch.setenv("S3_BUCKET_NAME", "photos-bucket")
    monkeypatch.setenv("AWS_REGION", "eu-west-1")
    monkeypatch.setenv("AWS_ACCESS_KEY_ID", "example-access-key-id")
    monkeypatch.setenv("AWS_SECRET_ACCESS_KEY", "example-secret-access-key")

    calls: list[dict[str, object]] = []

    class _FakeS3Client:
        def put_object(self, **kwargs: object) -> None:
            calls.append(kwargs)

    created_with: dict[str, object] = {}

    def _fake_client(service_name: str, **kwargs: object) -> _FakeS3Client:
        created_with["service_name"] = service_name
        created_with.update(kwargs)
        return _FakeS3Client()

    monkeypatch.setattr("app.services.boto3.client", _fake_client)

    process_photo_image(session, photo, content)

    assert photo.status == READY_PHOTO_STATUS
    assert photo.display_url is not None
    assert photo.display_url.startswith("https://photos-bucket.s3.eu-west-1.amazonaws.com/")
    assert photo.display_url.endswith("display.jpg")
    assert len(calls) == 2
    assert {call["Bucket"] for call in calls} == {"photos-bucket"}
    assert created_with["service_name"] == "s3"
    assert created_with["aws_access_key_id"] == "example-access-key-id"
    assert created_with["aws_secret_access_key"] == "example-secret-access-key"
    assert created_with["region_name"] == "eu-west-1"


def test_ac023_without_a_configured_bucket_a_local_placeholder_url_is_used(
    session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.delenv("S3_BUCKET_NAME", raising=False)
    user = _make_user(session)
    photo = _make_photo(session, user)
    content = _real_jpeg_bytes(width=800, height=600)

    process_photo_image(session, photo, content)

    assert photo.status == READY_PHOTO_STATUS
    assert photo.display_url is not None
    assert photo.display_url.startswith("/static/photos/")
    assert photo.thumbnail_url is not None
    assert photo.thumbnail_url.startswith("/static/photos/")


def test_ac024_corrupted_file_never_gets_a_display_or_thumbnail_version(
    session: Session,
) -> None:
    user = _make_user(session)
    photo = _make_photo(session, user)
    # Passes the upload's format/size check (it is the right size and named like a
    # JPG) but is not actually decodable as an image.
    corrupted_content = b"\x00" * (200 * 1024)

    process_photo_image(session, photo, corrupted_content)

    assert photo.status == FAILED_PHOTO_STATUS
    assert photo.display_url is None
    assert photo.thumbnail_url is None
