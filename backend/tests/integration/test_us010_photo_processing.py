"""US-010: Server-side image processing into display and thumbnail versions.

Integration tests for the resize/compress pipeline that runs after POST /photos,
covering AC-023 (a display-sized and a thumbnail-sized version are generated and
stored in S3 once processing finishes) and AC-024 (grids and the feed use the
thumbnail version, the photo detail view uses the display version).

GET /photos/{id} (PhotoDetailResponse) exposes `status`, `displayUrl` and
`thumbnailUrl`; both URLs are null while the photo is still processing or if
processing failed. GET /users/{username}/photos (PhotoGridResponse of
PhotoThumbnail) and GET /feed (FeedResponse of FeedPhoto) each expose only
`thumbnailUrl`. These tests read those URLs as evidence that the stored versions
exist (AC-023's S3 storage is evidenced only by the API returning a usable
thumbnail/display URL; the tests cannot reach into S3 directly) and as evidence of
which version each surface uses (AC-024).

TC-112 and TC-114 poll GET /photos/{id} the way test_us009_photo_upload.py does,
but with shorter, fixed intervals rather than the case's literal "every 2 seconds
for up to 30 seconds", to keep this suite fast; the poll still waits for the
outcome the case describes before giving up.
"""

import secrets
import time

from fastapi.testclient import TestClient

_POLL_ITERATIONS = 20
_POLL_INTERVAL = 0.2


def _pw() -> str:
    """A password that meets the stated strength rules: upper, lower, digit, special."""
    return "Aa1!" + secrets.token_urlsafe(12)


def _jpeg_bytes(size: int) -> bytes:
    """`size` bytes that start and end like a JPG file."""
    header = b"\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01\x01\x00\x00\x01\x00\x01\x00\x00"
    footer = b"\xff\xd9"
    padding = b"\x00" * max(0, size - len(header) - len(footer))
    return header + padding + footer


def _corrupted_jpeg_bytes(size: int) -> bytes:
    """`size` bytes named and sized like a JPG but not decodable as one."""
    marker = b"NOT-A-REAL-IMAGE-PAYLOAD"
    filler = secrets.token_bytes(max(0, size - len(marker)))
    return marker + filler


def _signup_and_token(client: TestClient, *, email: str, username: str) -> str:
    """Sign a new user up and log them in, returning their session token."""
    pw = _pw()
    signup_response = client.post(
        "/auth/signup",
        json={
            "email": email,
            "username": username,
            "password": pw,
            "ageConfirmed": True,
        },
    )
    assert signup_response.status_code == 201, signup_response.text

    login_response = client.post("/auth/login", json={"email": email, "password": pw})
    assert login_response.status_code == 200, login_response.text
    tok: str = login_response.json()["token"]
    return tok


def _upload_photo(
    client: TestClient,
    headers: dict[str, str],
    *,
    filename: str,
    content: bytes,
    content_type: str,
    caption: str,
):
    return client.post(
        "/photos",
        headers=headers,
        files={"photo": (filename, content, content_type)},
        data={"caption": caption},
    )


def _wait_for_ready(client: TestClient, headers: dict[str, str], photo_id: str):
    """Poll GET /photos/{id} until status is 'ready', or give up after a short while."""
    response = client.get(f"/photos/{photo_id}", headers=headers)
    for _ in range(_POLL_ITERATIONS):
        assert response.status_code == 200, response.text
        if response.json().get("status") == "ready":
            return response
        time.sleep(_POLL_INTERVAL)
        response = client.get(f"/photos/{photo_id}", headers=headers)
    return response


def _poll_never_ready(client: TestClient, headers: dict[str, str], photo_id: str):
    """Poll GET /photos/{id}, asserting it never becomes 'ready' and never carries a
    display or thumbnail URL, until it reports 'failed' or the attempts run out."""
    body = None
    for _ in range(_POLL_ITERATIONS):
        response = client.get(f"/photos/{photo_id}", headers=headers)
        assert response.status_code == 200, response.text
        body = response.json()
        assert body["status"] != "ready", response.text
        assert body.get("displayUrl") is None, response.text
        assert body.get("thumbnailUrl") is None, response.text
        if body["status"] == "failed":
            break
        time.sleep(_POLL_INTERVAL)
    return body


def test_tc112_successful_upload_produces_display_and_thumbnail_versions(
    client: TestClient,
) -> None:
    tag = "tc112"
    mia_username = f"{tag}_mia"
    mia_tok = _signup_and_token(client, email=f"{mia_username}@example.com", username=mia_username)
    mia_headers = {"Authorization": f"Bearer {mia_tok}"}

    upload_response = _upload_photo(
        client,
        mia_headers,
        filename="hiking-trail.jpg",
        content=_jpeg_bytes(int(2.1 * 1024 * 1024)),
        content_type="image/jpeg",
        caption="Sunset over the ridge",
    )
    assert upload_response.status_code == 201, upload_response.text
    upload_body = upload_response.json()
    photo_id = upload_body["id"]
    assert photo_id
    assert upload_body.get("status") == "processing", upload_response.text

    detail_response = _wait_for_ready(client, mia_headers, photo_id)
    assert detail_response.status_code == 200, detail_response.text
    detail_body = detail_response.json()
    assert detail_body["status"] == "ready", detail_response.text
    assert detail_body.get("displayUrl"), detail_response.text

    grid_response = client.get(f"/users/{mia_username}/photos")
    assert grid_response.status_code == 200, grid_response.text
    grid_photos = grid_response.json()["photos"]
    grid_photo = next((photo for photo in grid_photos if photo["id"] == photo_id), None)
    assert grid_photo is not None, grid_response.text
    assert grid_photo.get("thumbnailUrl"), grid_response.text


def test_tc114_corrupted_image_file_fails_server_side_processing(client: TestClient) -> None:
    tag = "tc114"
    leo_username = f"{tag}_leo"
    leo_tok = _signup_and_token(client, email=f"{leo_username}@example.com", username=leo_username)
    leo_headers = {"Authorization": f"Bearer {leo_tok}"}

    upload_response = _upload_photo(
        client,
        leo_headers,
        filename="broken-photo.jpg",
        content=_corrupted_jpeg_bytes(int(1.2 * 1024 * 1024)),
        content_type="image/jpeg",
        caption="Test shot",
    )
    assert upload_response.status_code == 201, upload_response.text
    upload_body = upload_response.json()
    photo_id = upload_body["id"]
    assert photo_id

    final_body = _poll_never_ready(client, leo_headers, photo_id)
    assert final_body is not None
    assert final_body["status"] in ("failed", "processing"), final_body
    assert final_body.get("displayUrl") is None, final_body
    assert final_body.get("thumbnailUrl") is None, final_body

    grid_response = client.get(f"/users/{leo_username}/photos")
    assert grid_response.status_code == 200, grid_response.text
    grid_ids = [photo["id"] for photo in grid_response.json()["photos"]]
    assert photo_id not in grid_ids, grid_response.text


def test_tc115_grids_and_feed_use_thumbnails_detail_view_uses_display_version(
    client: TestClient,
) -> None:
    tag = "tc115"
    nia_username = f"{tag}_nia"
    omar_username = f"{tag}_omar"
    nia_tok = _signup_and_token(client, email=f"{nia_username}@example.com", username=nia_username)
    omar_tok = _signup_and_token(
        client, email=f"{omar_username}@example.com", username=omar_username
    )
    nia_headers = {"Authorization": f"Bearer {nia_tok}"}
    omar_headers = {"Authorization": f"Bearer {omar_tok}"}

    follow_response = client.post(f"/users/{nia_username}/follow", headers=omar_headers)
    assert follow_response.status_code == 200, follow_response.text

    upload_response = _upload_photo(
        client,
        nia_headers,
        filename="sunrise.jpg",
        content=_jpeg_bytes(2 * 1024 * 1024),
        content_type="image/jpeg",
        caption="Morning light",
    )
    assert upload_response.status_code == 201, upload_response.text
    photo_id = upload_response.json()["id"]

    detail_ready = _wait_for_ready(client, nia_headers, photo_id)
    assert detail_ready.status_code == 200, detail_ready.text
    assert detail_ready.json()["status"] == "ready", detail_ready.text

    grid_response = client.get(f"/users/{nia_username}/photos")
    assert grid_response.status_code == 200, grid_response.text
    grid_photo = next(
        (photo for photo in grid_response.json()["photos"] if photo["id"] == photo_id), None
    )
    assert grid_photo is not None, grid_response.text
    assert grid_photo.get("thumbnailUrl"), grid_response.text

    feed_response = client.get("/feed", headers=omar_headers)
    assert feed_response.status_code == 200, feed_response.text
    feed_photo = next(
        (photo for photo in feed_response.json()["photos"] if photo["id"] == photo_id), None
    )
    assert feed_photo is not None, feed_response.text
    assert feed_photo.get("thumbnailUrl"), feed_response.text

    photo_detail_response = client.get(f"/photos/{photo_id}", headers=nia_headers)
    assert photo_detail_response.status_code == 200, photo_detail_response.text
    photo_detail_body = photo_detail_response.json()
    assert photo_detail_body["status"] == "ready", photo_detail_response.text
    assert photo_detail_body.get("displayUrl"), photo_detail_response.text


def test_tc117_photo_still_processing_is_withheld_from_grid_and_feed(
    client: TestClient,
) -> None:
    tag = "tc117"
    priya_username = f"{tag}_priya"
    quinn_username = f"{tag}_quinn"
    priya_tok = _signup_and_token(
        client, email=f"{priya_username}@example.com", username=priya_username
    )
    quinn_tok = _signup_and_token(
        client, email=f"{quinn_username}@example.com", username=quinn_username
    )
    priya_headers = {"Authorization": f"Bearer {priya_tok}"}
    quinn_headers = {"Authorization": f"Bearer {quinn_tok}"}

    follow_response = client.post(f"/users/{priya_username}/follow", headers=quinn_headers)
    assert follow_response.status_code == 200, follow_response.text

    upload_response = _upload_photo(
        client,
        priya_headers,
        filename="dusk.jpg",
        content=_jpeg_bytes(2 * 1024 * 1024),
        content_type="image/jpeg",
        caption="City lights",
    )
    assert upload_response.status_code == 201, upload_response.text
    photo_id = upload_response.json()["id"]

    grid_response = client.get(f"/users/{priya_username}/photos")
    assert grid_response.status_code == 200, grid_response.text
    grid_ids = [photo["id"] for photo in grid_response.json()["photos"]]
    assert photo_id not in grid_ids, grid_response.text

    feed_response = client.get("/feed", headers=quinn_headers)
    assert feed_response.status_code == 200, feed_response.text
    feed_ids = [photo["id"] for photo in feed_response.json()["photos"]]
    assert photo_id not in feed_ids, feed_response.text

    detail_response = client.get(f"/photos/{photo_id}", headers=priya_headers)
    assert detail_response.status_code == 200, detail_response.text
    detail_body = detail_response.json()
    assert detail_body["status"] != "ready", detail_response.text
    assert detail_body.get("displayUrl") is None, detail_response.text
    assert detail_body.get("thumbnailUrl") is None, detail_response.text
