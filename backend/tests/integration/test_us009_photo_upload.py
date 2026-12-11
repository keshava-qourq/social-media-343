"""US-009: Upload a photo with a caption.

Integration tests for POST /photos, covering AC-020 (a valid JPG/PNG of 5MB or less with
a caption within the length limit is stored, shown on the owner's profile and in a
follower's feed, caption as plain text), AC-021 (a file that is not JPG/PNG, or over
5MB, is rejected with the allowed formats and size limit stated) and AC-022 (a caption
over the length limit is rejected with the maximum length stated).

The task names only `POST /photos` as this story's endpoint. The API spec
(frontend/src/api/openapi.json) does not yet define it, nor `GET /photos/{id}` or
`GET /feed` that TC-104's steps call: none of the three appear in the committed spec,
which the Backend Developer has not regenerated for this story yet. These tests call
them exactly as TC-104 describes (`/photos`, multipart fields `photo`/`caption`,
`GET /photos/{id}`, `GET /feed`), guessing at field names (`id`, `status`, `caption`)
from the pattern `PUT /me/avatar` and `GET /users/{username}/photos` use elsewhere in
the spec. See `risk` in the task report: a mismatch here is a finding about the
implementation or the spec, not about the test case.
"""

import secrets
import time

from fastapi.testclient import TestClient


def _pw() -> str:
    """A password that meets the stated strength rules: upper, lower, digit, special."""
    return "Aa1!" + secrets.token_urlsafe(12)


def _jpeg_bytes(size: int) -> bytes:
    """`size` bytes that start and end like a JPG file."""
    header = b"\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01\x01\x00\x00\x01\x00\x01\x00\x00"
    footer = b"\xff\xd9"
    padding = b"\x00" * max(0, size - len(header) - len(footer))
    return header + padding + footer


def _pdf_bytes(size: int) -> bytes:
    """`size` bytes that start like a PDF file."""
    header = b"%PDF-1.4\n"
    padding = b"\x00" * max(0, size - len(header))
    return header + padding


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
    """Poll GET /photos/{id} until processing finishes, or give up after a short while."""
    response = client.get(f"/photos/{photo_id}", headers=headers)
    for _ in range(20):
        assert response.status_code == 200, response.text
        body = response.json()
        status = body.get("status")
        if status in ("ready", None) or body.get("ready") is True:
            return response
        time.sleep(0.2)
        response = client.get(f"/photos/{photo_id}", headers=headers)
    return response


def test_tc104_valid_photo_upload_is_stored_and_visible_on_profile_and_followers_feed(
    client: TestClient,
) -> None:
    tag = "tc104"
    alice_username = f"{tag}_alice"
    bob_username = f"{tag}_bob"
    alice_tok = _signup_and_token(
        client, email=f"{alice_username}@example.com", username=alice_username
    )
    bob_tok = _signup_and_token(client, email=f"{bob_username}@example.com", username=bob_username)
    alice_headers = {"Authorization": f"Bearer {alice_tok}"}
    bob_headers = {"Authorization": f"Bearer {bob_tok}"}

    follow_response = client.post(f"/users/{alice_username}/follow", headers=bob_headers)
    assert follow_response.status_code == 200, follow_response.text

    upload_response = _upload_photo(
        client,
        alice_headers,
        filename="photo-alice-001.jpg",
        content=_jpeg_bytes(2 * 1024 * 1024),
        content_type="image/jpeg",
        caption="Sunset at the beach",
    )
    assert upload_response.status_code == 201, upload_response.text
    upload_body = upload_response.json()
    photo_id = upload_body["id"]
    assert photo_id

    photo_response = _wait_for_ready(client, alice_headers, photo_id)
    assert photo_response.status_code == 200, photo_response.text
    photo_body = photo_response.json()
    assert photo_body["caption"] == "Sunset at the beach"

    grid_response = client.get(f"/users/{alice_username}/photos")
    assert grid_response.status_code == 200, grid_response.text
    grid_body = grid_response.json()
    assert grid_body["photos"]
    assert grid_body["photos"][0]["id"] == photo_id

    feed_response = client.get("/feed", headers=bob_headers)
    assert feed_response.status_code == 200, feed_response.text
    feed_body = feed_response.json()
    assert feed_body["photos"]
    assert feed_body["photos"][0]["id"] == photo_id


def test_tc106_upload_rejected_for_unsupported_file_type(client: TestClient) -> None:
    tag = "tc106"
    alice_username = f"{tag}_alice"
    alice_tok = _signup_and_token(
        client, email=f"{alice_username}@example.com", username=alice_username
    )
    alice_headers = {"Authorization": f"Bearer {alice_tok}"}

    response = _upload_photo(
        client,
        alice_headers,
        filename="resume-alice.pdf",
        content=_pdf_bytes(1 * 1024 * 1024),
        content_type="application/pdf",
        caption="Test upload",
    )

    assert response.status_code == 400, response.text
    message = response.text.lower()
    assert "jpg" in message or "png" in message, response.text
    assert "5" in message and "mb" in message, response.text

    grid_response = client.get(f"/users/{alice_username}/photos")
    assert grid_response.status_code == 200, grid_response.text
    assert grid_response.json()["photos"] == []


def test_tc107_upload_rejected_for_file_exceeding_size_limit(client: TestClient) -> None:
    tag = "tc107"
    alice_username = f"{tag}_alice"
    alice_tok = _signup_and_token(
        client, email=f"{alice_username}@example.com", username=alice_username
    )
    alice_headers = {"Authorization": f"Bearer {alice_tok}"}

    response = _upload_photo(
        client,
        alice_headers,
        filename="big-photo-alice.jpg",
        content=_jpeg_bytes(6 * 1024 * 1024),
        content_type="image/jpeg",
        caption="Too big",
    )

    assert response.status_code == 400, response.text
    message = response.text.lower()
    assert "5" in message and "mb" in message, response.text
    assert "jpg" in message or "png" in message, response.text

    grid_response = client.get(f"/users/{alice_username}/photos")
    assert grid_response.status_code == 200, grid_response.text
    assert grid_response.json()["photos"] == []


def test_tc110_upload_rejected_for_caption_exceeding_maximum_length(client: TestClient) -> None:
    tag = "tc110"
    alice_username = f"{tag}_alice"
    alice_tok = _signup_and_token(
        client, email=f"{alice_username}@example.com", username=alice_username
    )
    alice_headers = {"Authorization": f"Bearer {alice_tok}"}

    long_caption = "a" * 5000

    response = _upload_photo(
        client,
        alice_headers,
        filename="photo-alice-003.jpg",
        content=_jpeg_bytes(2 * 1024 * 1024),
        content_type="image/jpeg",
        caption=long_caption,
    )

    assert response.status_code == 400, response.text
    message = response.text.lower()
    assert "caption" in message, response.text
    assert "length" in message or "character" in message or "max" in message, response.text

    grid_response = client.get(f"/users/{alice_username}/photos")
    assert grid_response.status_code == 200, grid_response.text
    assert grid_response.json()["photos"] == []
