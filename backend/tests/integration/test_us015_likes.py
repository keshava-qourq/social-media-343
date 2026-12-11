"""US-015: Like and unlike a photo once per user.

Integration tests for POST and DELETE /photos/{id}/likes, covering AC-034 (liking an
unliked photo raises its like count by one and marks it as liked by the viewer),
AC-035 (liking an already-liked photo is a no-op: the like still counts only once) and
AC-036 (removing a like lowers the count by one and clears the viewer's liked state; an
unlike on a photo never liked is itself a no-op).

The API spec (frontend/src/api/openapi.json) defines `POST /photos/{id}/likes` (200
`LikeResponse` with `id`, `likeCount`, `viewerHasLiked`) and `DELETE /photos/{id}/likes`
(200 `UnlikeResponse`, same shape). `GET /photos/{id}` (`PhotoDetailResponse`) is the
only way to re-read a photo's `likeCount` and `viewerHasLiked` after the call, and it
carries `security: HTTPBearer`, the same way `GET /feed` does in test_us013_feed.py,
where an unauthenticated call is rejected with 401. TC-120's second step asks for an
unauthenticated `GET /photos/{id}` to still show a like count of 0: this test calls it
exactly as the case describes, but see `risk` in the task report for the likely
contradiction with the spec's required auth on that endpoint.

None of the spec's endpoints create a photo or a like by a given id (P-2001, P-2010,
etc.): each test builds its own photo through `POST /photos` and its own like through
`POST /photos/{id}/likes`, the only documented ways to do either, following the same
approach test_us011_delete_photo.py and test_us012_follow.py took for their stories.
"""

import secrets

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
    """Upload a photo as the given caller, and return its id."""
    response = client.post(
        "/photos",
        headers=headers,
        files={"photo": (filename, _jpeg_bytes(2 * 1024 * 1024), "image/jpeg")},
        data={"caption": caption},
    )
    assert response.status_code == 201, response.text
    photo_id: str = response.json()["id"]
    return photo_id


def test_tc118_like_a_photo_for_the_first_time(client: TestClient) -> None:
    tag = "tc118"
    bob_username = f"{tag}_bob"
    alice_username = f"{tag}_alice"
    bob_tok = _signup_and_token(client, email=f"{bob_username}@example.com", username=bob_username)
    alice_tok = _signup_and_token(
        client, email=f"{alice_username}@example.com", username=alice_username
    )
    bob_headers = {"Authorization": f"Bearer {bob_tok}"}
    alice_headers = {"Authorization": f"Bearer {alice_tok}"}

    photo_id = _upload_photo(client, bob_headers, filename="tc118-sunset.jpg", caption="Sunset")

    like_response = client.post(f"/photos/{photo_id}/likes", headers=alice_headers)
    assert like_response.status_code == 200, like_response.text
    like_body = like_response.json()
    assert like_body["likeCount"] == 1
    assert like_body["viewerHasLiked"] is True

    get_response = client.get(f"/photos/{photo_id}", headers=alice_headers)
    assert get_response.status_code == 200, get_response.text
    get_body = get_response.json()
    assert get_body["likeCount"] == 1
    assert get_body["viewerHasLiked"] is True


def test_tc120_liking_a_photo_without_being_logged_in_is_rejected(client: TestClient) -> None:
    tag = "tc120"
    bob_username = f"{tag}_bob"
    bob_tok = _signup_and_token(client, email=f"{bob_username}@example.com", username=bob_username)
    bob_headers = {"Authorization": f"Bearer {bob_tok}"}

    photo_id = _upload_photo(
        client, bob_headers, filename="tc120-city-lights.jpg", caption="City lights"
    )

    like_response = client.post(f"/photos/{photo_id}/likes")
    assert like_response.status_code == 401, like_response.text

    get_response = client.get(f"/photos/{photo_id}")
    assert get_response.status_code == 200, get_response.text
    assert get_response.json()["likeCount"] == 0


def test_tc121_liking_a_photo_that_does_not_exist_is_rejected(client: TestClient) -> None:
    tag = "tc121"
    alice_username = f"{tag}_alice"
    alice_tok = _signup_and_token(
        client, email=f"{alice_username}@example.com", username=alice_username
    )
    alice_headers = {"Authorization": f"Bearer {alice_tok}"}

    like_response = client.post(f"/photos/{tag}-nonexistent-photo/likes", headers=alice_headers)
    assert like_response.status_code == 404, like_response.text


def test_tc122_liking_an_already_liked_photo_does_not_add_a_second_like(
    client: TestClient,
) -> None:
    tag = "tc122"
    bob_username = f"{tag}_bob"
    alice_username = f"{tag}_alice"
    bob_tok = _signup_and_token(client, email=f"{bob_username}@example.com", username=bob_username)
    alice_tok = _signup_and_token(
        client, email=f"{alice_username}@example.com", username=alice_username
    )
    bob_headers = {"Authorization": f"Bearer {bob_tok}"}
    alice_headers = {"Authorization": f"Bearer {alice_tok}"}

    photo_id = _upload_photo(
        client, bob_headers, filename="tc122-morning-coffee.jpg", caption="Morning coffee"
    )

    first_like = client.post(f"/photos/{photo_id}/likes", headers=alice_headers)
    assert first_like.status_code == 200, first_like.text
    assert first_like.json()["likeCount"] == 1

    second_like = client.post(f"/photos/{photo_id}/likes", headers=alice_headers)
    assert second_like.status_code == 200, second_like.text
    assert second_like.json()["likeCount"] == 1

    get_response = client.get(f"/photos/{photo_id}", headers=alice_headers)
    assert get_response.status_code == 200, get_response.text
    get_body = get_response.json()
    assert get_body["likeCount"] == 1
    assert get_body["viewerHasLiked"] is True


def test_tc124_remove_a_like_decreases_the_like_count(client: TestClient) -> None:
    tag = "tc124"
    bob_username = f"{tag}_bob"
    alice_username = f"{tag}_alice"
    bob_tok = _signup_and_token(client, email=f"{bob_username}@example.com", username=bob_username)
    alice_tok = _signup_and_token(
        client, email=f"{alice_username}@example.com", username=alice_username
    )
    bob_headers = {"Authorization": f"Bearer {bob_tok}"}
    alice_headers = {"Authorization": f"Bearer {alice_tok}"}

    photo_id = _upload_photo(
        client, bob_headers, filename="tc124-beach-day.jpg", caption="Beach day"
    )

    like_response = client.post(f"/photos/{photo_id}/likes", headers=alice_headers)
    assert like_response.status_code == 200, like_response.text
    assert like_response.json()["likeCount"] == 1

    unlike_response = client.delete(f"/photos/{photo_id}/likes", headers=alice_headers)
    assert unlike_response.status_code == 200, unlike_response.text
    unlike_body = unlike_response.json()
    assert unlike_body["likeCount"] == 0
    assert unlike_body["viewerHasLiked"] is False

    get_response = client.get(f"/photos/{photo_id}", headers=alice_headers)
    assert get_response.status_code == 200, get_response.text
    get_body = get_response.json()
    assert get_body["likeCount"] == 0
    assert get_body["viewerHasLiked"] is False


def test_tc126_removing_a_like_that_was_never_given_is_a_no_op(client: TestClient) -> None:
    tag = "tc126"
    carol_username = f"{tag}_carol"
    alice_username = f"{tag}_alice"
    carol_tok = _signup_and_token(
        client, email=f"{carol_username}@example.com", username=carol_username
    )
    alice_tok = _signup_and_token(
        client, email=f"{alice_username}@example.com", username=alice_username
    )
    carol_headers = {"Authorization": f"Bearer {carol_tok}"}
    alice_headers = {"Authorization": f"Bearer {alice_tok}"}

    photo_id = _upload_photo(
        client, carol_headers, filename="tc126-never-liked.jpg", caption="Never liked"
    )

    unlike_response = client.delete(f"/photos/{photo_id}/likes", headers=alice_headers)
    assert unlike_response.status_code == 200, unlike_response.text
    unlike_body = unlike_response.json()
    assert unlike_body["likeCount"] == 0
    assert unlike_body["viewerHasLiked"] is False

    get_response = client.get(f"/photos/{photo_id}", headers=alice_headers)
    assert get_response.status_code == 200, get_response.text
    get_body = get_response.json()
    assert get_body["likeCount"] == 0
    assert get_body["viewerHasLiked"] is False
