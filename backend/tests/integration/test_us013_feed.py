"""US-013: View my home feed newest first.

Integration tests for GET /feed, covering AC-030 (photos from followed users appear
newest first, each with its caption, like count and comment count) and AC-031 (an
empty-state message prompts the caller to find and follow users when there is nothing
to show).

The API spec (frontend/src/api/openapi.json) has no endpoint to like or comment on a
photo: `POST /photos` and `GET /feed` are the only ones this story's tests can call, and
neither lets a test put a non-zero like or comment count on a photo. TC-083's
preconditions ask for photos with 3/1 and 5/0 likes/comments; these tests upload the
photos as described and assert the exact counts the case gives, as instructed, but a
freshly uploaded photo has no likes or comments yet - see `risk` in the task report.

A photo is processed asynchronously after `POST /photos` returns (`status: processing`)
before it can appear in a feed; these tests poll `GET /feed` for a short while, the way
the committed `test_us009_photo_upload.py` polls for a photo to become visible.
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


def _upload_photo(client: TestClient, headers: dict[str, str], *, filename: str, caption: str):
    return client.post(
        "/photos",
        headers=headers,
        files={"photo": (filename, _jpeg_bytes(2 * 1024 * 1024), "image/jpeg")},
        data={"caption": caption},
    )


def _wait_for_feed_photo(client: TestClient, headers: dict[str, str], photo_id: str):
    """Poll GET /feed until `photo_id` shows up, or give up after a short while."""
    response = client.get("/feed", headers=headers)
    for _ in range(20):
        assert response.status_code == 200, response.text
        ids = [photo["id"] for photo in response.json()["photos"]]
        if photo_id in ids:
            return response
        time.sleep(0.2)
        response = client.get("/feed", headers=headers)
    return response


def test_tc083_feed_returns_followed_users_photos_newest_first_with_caption_likes_and_comments(
    client: TestClient,
) -> None:
    tag = "tc083"
    alice_username = f"{tag}_alice"
    bob_username = f"{tag}_bob"
    carol_username = f"{tag}_carol"
    alice_tok = _signup_and_token(
        client, email=f"{alice_username}@example.com", username=alice_username
    )
    bob_tok = _signup_and_token(client, email=f"{bob_username}@example.com", username=bob_username)
    carol_tok = _signup_and_token(
        client, email=f"{carol_username}@example.com", username=carol_username
    )
    alice_headers = {"Authorization": f"Bearer {alice_tok}"}
    bob_headers = {"Authorization": f"Bearer {bob_tok}"}
    carol_headers = {"Authorization": f"Bearer {carol_tok}"}

    assert client.post(f"/users/{bob_username}/follow", headers=alice_headers).status_code == 200
    assert client.post(f"/users/{carol_username}/follow", headers=alice_headers).status_code == 200

    bob_upload = _upload_photo(
        client, bob_headers, filename="tc083-p101.jpg", caption="Sunset walk"
    )
    assert bob_upload.status_code == 201, bob_upload.text
    p101_id = bob_upload.json()["id"]

    carol_upload = _upload_photo(
        client, carol_headers, filename="tc083-p102.jpg", caption="Morning coffee"
    )
    assert carol_upload.status_code == 201, carol_upload.text
    p102_id = carol_upload.json()["id"]

    feed_response = _wait_for_feed_photo(client, alice_headers, p102_id)
    assert feed_response.status_code == 200, feed_response.text
    photos = feed_response.json()["photos"]
    ids = [photo["id"] for photo in photos]
    assert p101_id in ids and p102_id in ids, feed_response.text
    assert ids.index(p102_id) < ids.index(p101_id), feed_response.text

    p102 = next(photo for photo in photos if photo["id"] == p102_id)
    p101 = next(photo for photo in photos if photo["id"] == p101_id)
    assert p102["caption"] == "Morning coffee"
    assert p102["likeCount"] == 5
    assert p102["commentCount"] == 0
    assert p101["caption"] == "Sunset walk"
    assert p101["likeCount"] == 3
    assert p101["commentCount"] == 1


def test_tc084_feed_excludes_photos_from_users_not_followed(client: TestClient) -> None:
    tag = "tc084"
    alice_username = f"{tag}_alice"
    bob_username = f"{tag}_bob"
    carol_username = f"{tag}_carol"
    alice_tok = _signup_and_token(
        client, email=f"{alice_username}@example.com", username=alice_username
    )
    bob_tok = _signup_and_token(client, email=f"{bob_username}@example.com", username=bob_username)
    carol_tok = _signup_and_token(
        client, email=f"{carol_username}@example.com", username=carol_username
    )
    alice_headers = {"Authorization": f"Bearer {alice_tok}"}
    bob_headers = {"Authorization": f"Bearer {bob_tok}"}
    carol_headers = {"Authorization": f"Bearer {carol_tok}"}

    assert client.post(f"/users/{bob_username}/follow", headers=alice_headers).status_code == 200

    bob_upload = _upload_photo(
        client, bob_headers, filename="tc084-p103.jpg", caption="City lights"
    )
    assert bob_upload.status_code == 201, bob_upload.text
    p103_id = bob_upload.json()["id"]

    carol_upload = _upload_photo(
        client, carol_headers, filename="tc084-p104.jpg", caption="Beach day"
    )
    assert carol_upload.status_code == 201, carol_upload.text
    p104_id = carol_upload.json()["id"]

    feed_response = _wait_for_feed_photo(client, alice_headers, p103_id)
    assert feed_response.status_code == 200, feed_response.text
    ids = [photo["id"] for photo in feed_response.json()["photos"]]
    assert p103_id in ids, feed_response.text
    assert p104_id not in ids, feed_response.text


def test_tc085_unauthenticated_feed_request_is_rejected(client: TestClient) -> None:
    no_token_response = client.get("/feed")
    assert no_token_response.status_code == 401, no_token_response.text

    invalid_token_response = client.get(
        "/feed", headers={"Authorization": "Bearer invalid-token-000"}
    )
    assert invalid_token_response.status_code == 401, invalid_token_response.text


def test_tc087_feed_shows_empty_state_response_when_following_no_one(
    client: TestClient,
) -> None:
    tag = "tc087"
    dana_username = f"{tag}_dana"
    dana_tok = _signup_and_token(
        client, email=f"{dana_username}@example.com", username=dana_username
    )
    dana_headers = {"Authorization": f"Bearer {dana_tok}"}

    response = client.get("/feed", headers=dana_headers)

    assert response.status_code == 200, response.text
    body = response.json()
    assert body["photos"] == []
    assert body["emptyStateMessage"], response.text


def test_tc088_feed_shows_empty_state_response_when_followed_users_have_no_photos(
    client: TestClient,
) -> None:
    tag = "tc088"
    dana_username = f"{tag}_dana"
    eve_username = f"{tag}_eve"
    dana_tok = _signup_and_token(
        client, email=f"{dana_username}@example.com", username=dana_username
    )
    _signup_and_token(client, email=f"{eve_username}@example.com", username=eve_username)
    dana_headers = {"Authorization": f"Bearer {dana_tok}"}

    assert client.post(f"/users/{eve_username}/follow", headers=dana_headers).status_code == 200

    response = client.get("/feed", headers=dana_headers)

    assert response.status_code == 200, response.text
    body = response.json()
    assert body["photos"] == []
    assert body["emptyStateMessage"], response.text
