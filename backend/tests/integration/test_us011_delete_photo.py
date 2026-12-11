"""US-011: Delete my own photo.

Integration tests for DELETE /photos/{id}, covering AC-025 (deleting a photo you own
removes it and its stored versions, and it no longer appears on your profile or in any
follower's feed) and AC-026, as exercised through TC-102's non-owner delete attempt.

The API spec (frontend/src/api/openapi.json) defines `DELETE /photos/{id}` (200 with
`DeletePhotoResponse`, 403, 404) but does not yet define `GET /photos/{id}` or
`GET /feed` that TC-098, TC-099 and TC-102's steps call: neither appears in the
committed spec. These tests call them exactly as the cases describe, guessing at the
field names (`id`, `caption`) from the pattern `POST /photos` and
`GET /users/{username}/photos` use elsewhere in the spec, following the same approach
test_us009_photo_upload.py took for the same missing endpoints. See `risk` in the task
report: a mismatch here is a finding about the implementation or the spec, not about
the test case.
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
    client: TestClient, headers: dict[str, str], *, filename: str, caption: str
) -> str:
    """Upload a photo as the given caller, and return its id once processing finishes."""
    response = client.post(
        "/photos",
        headers=headers,
        files={"photo": (filename, _jpeg_bytes(2 * 1024 * 1024), "image/jpeg")},
        data={"caption": caption},
    )
    assert response.status_code == 201, response.text
    photo_id: str = response.json()["id"]

    ready_response = client.get(f"/photos/{photo_id}", headers=headers)
    for _ in range(20):
        assert ready_response.status_code == 200, ready_response.text
        body = ready_response.json()
        status = body.get("status")
        if status in ("ready", None) or body.get("ready") is True:
            break
        time.sleep(0.2)
        ready_response = client.get(f"/photos/{photo_id}", headers=headers)
    return photo_id


def test_tc098_owner_deletes_own_photo_and_it_disappears_everywhere(
    client: TestClient,
) -> None:
    tag = "tc098"
    maria_username = f"{tag}_maria"
    liam_username = f"{tag}_liam"
    maria_tok = _signup_and_token(
        client, email=f"{maria_username}@example.com", username=maria_username
    )
    liam_tok = _signup_and_token(
        client, email=f"{liam_username}@example.com", username=liam_username
    )
    maria_headers = {"Authorization": f"Bearer {maria_tok}"}
    liam_headers = {"Authorization": f"Bearer {liam_tok}"}

    follow_response = client.post(f"/users/{maria_username}/follow", headers=liam_headers)
    assert follow_response.status_code == 200, follow_response.text

    photo_id = _upload_photo(
        client, maria_headers, filename="sunset-walk.jpg", caption="Sunset walk"
    )

    profile_before = client.get(f"/users/{maria_username}/photos")
    assert profile_before.status_code == 200, profile_before.text
    assert photo_id in [p["id"] for p in profile_before.json()["photos"]]

    feed_before = client.get("/feed", headers=liam_headers)
    assert feed_before.status_code == 200, feed_before.text
    assert photo_id in [p["id"] for p in feed_before.json()["photos"]]

    delete_response = client.delete(f"/photos/{photo_id}", headers=maria_headers)
    assert delete_response.status_code == 200, delete_response.text

    get_response = client.get(f"/photos/{photo_id}", headers=maria_headers)
    assert get_response.status_code == 404, get_response.text

    profile_after = client.get(f"/users/{maria_username}/photos")
    assert profile_after.status_code == 200, profile_after.text
    assert photo_id not in [p["id"] for p in profile_after.json()["photos"]]

    feed_after = client.get("/feed", headers=liam_headers)
    assert feed_after.status_code == 200, feed_after.text
    assert photo_id not in [p["id"] for p in feed_after.json()["photos"]]


def test_tc099_delete_without_authentication_is_rejected(client: TestClient) -> None:
    tag = "tc099"
    maria_username = f"{tag}_maria"
    maria_tok = _signup_and_token(
        client, email=f"{maria_username}@example.com", username=maria_username
    )
    maria_headers = {"Authorization": f"Bearer {maria_tok}"}

    photo_id = _upload_photo(
        client, maria_headers, filename="no-auth-delete.jpg", caption="City lights"
    )

    delete_response = client.delete(f"/photos/{photo_id}")
    assert delete_response.status_code == 401, delete_response.text

    get_response = client.get(f"/photos/{photo_id}", headers=maria_headers)
    assert get_response.status_code == 200, get_response.text
    assert get_response.json()["id"] == photo_id


def test_tc100_deleting_an_already_deleted_photo_returns_not_found(
    client: TestClient,
) -> None:
    tag = "tc100"
    maria_username = f"{tag}_maria"
    maria_tok = _signup_and_token(
        client, email=f"{maria_username}@example.com", username=maria_username
    )
    maria_headers = {"Authorization": f"Bearer {maria_tok}"}

    photo_id = _upload_photo(
        client, maria_headers, filename="already-deleted.jpg", caption="Sunset walk"
    )

    first_delete = client.delete(f"/photos/{photo_id}", headers=maria_headers)
    assert first_delete.status_code == 200, first_delete.text

    second_delete = client.delete(f"/photos/{photo_id}", headers=maria_headers)
    assert second_delete.status_code == 404, second_delete.text


def test_tc102_non_owner_cannot_delete_another_users_photo(client: TestClient) -> None:
    tag = "tc102"
    maria_username = f"{tag}_maria"
    liam_username = f"{tag}_liam"
    maria_tok = _signup_and_token(
        client, email=f"{maria_username}@example.com", username=maria_username
    )
    liam_tok = _signup_and_token(
        client, email=f"{liam_username}@example.com", username=liam_username
    )
    maria_headers = {"Authorization": f"Bearer {maria_tok}"}
    liam_headers = {"Authorization": f"Bearer {liam_tok}"}

    photo_id = _upload_photo(
        client, maria_headers, filename="city-lights.jpg", caption="City lights"
    )

    delete_response = client.delete(f"/photos/{photo_id}", headers=liam_headers)
    assert delete_response.status_code == 403, delete_response.text

    get_response = client.get(f"/photos/{photo_id}", headers=maria_headers)
    assert get_response.status_code == 200, get_response.text
    assert get_response.json()["id"] == photo_id
