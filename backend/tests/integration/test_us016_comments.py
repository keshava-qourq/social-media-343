"""US-016: Comment on a photo.

Integration tests for GET /photos/{id}/comments, POST /photos/{id}/comments and
DELETE /comments/{id}, covering AC-037 (a comment within the length limit is stored
and appears in the photo's flat, non-threaded list attributed to its author), AC-038
(a comment longer than the allowed length, or an empty one, is rejected with a message
about the length rule) and AC-039 (a comment's author, or the owner of the photo it was
posted on, can delete it; nobody else can).

The API spec (frontend/src/api/openapi.json) defines `POST /photos/{id}/comments`
(`AddCommentRequest` with `comment`, 201 `CommentResponse` with `id`, `photoId`,
`comment`, `authorUsername`, `createdAt`), `GET /photos/{id}/comments` (200
`CommentListResponse` with `comments`) and `DELETE /comments/{id}` (200
`DeleteCommentResponse`, 403 when the caller is neither the comment's author nor the
photo's owner, 404 for no such comment). None of the spec's endpoints create a photo,
a user or a comment by a given id (P-100, C-301, etc.): each test builds its own photo
through `POST /photos` and its own users and comments through the documented
endpoints, following the same approach test_us015_likes.py took for its story.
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


def test_tc127_add_a_comment_within_the_length_limit(client: TestClient) -> None:
    tag = "tc127"
    bob_username = f"{tag}_bob"
    alice_username = f"{tag}_alice"
    bob_tok = _signup_and_token(client, email=f"{bob_username}@example.com", username=bob_username)
    alice_tok = _signup_and_token(
        client, email=f"{alice_username}@example.com", username=alice_username
    )
    bob_headers = {"Authorization": f"Bearer {bob_tok}"}
    alice_headers = {"Authorization": f"Bearer {alice_tok}"}

    photo_id = _upload_photo(client, bob_headers, filename="tc127-photo.jpg", caption="A photo")

    add_response = client.post(
        f"/photos/{photo_id}/comments",
        headers=alice_headers,
        json={"comment": "Great shot, Bob!"},
    )
    assert add_response.status_code == 201, add_response.text
    add_body = add_response.json()
    assert add_body["comment"] == "Great shot, Bob!"
    assert add_body["authorUsername"] == alice_username
    comment_id = add_body["id"]
    assert comment_id

    list_response = client.get(f"/photos/{photo_id}/comments", headers=alice_headers)
    assert list_response.status_code == 200, list_response.text
    comments = list_response.json()["comments"]
    matching = [c for c in comments if c["id"] == comment_id]
    assert len(matching) == 1, list_response.text
    assert matching[0]["comment"] == "Great shot, Bob!"
    assert matching[0]["authorUsername"] == alice_username


def test_tc129_reject_a_comment_that_exceeds_the_length_limit(client: TestClient) -> None:
    tag = "tc129"
    bob_username = f"{tag}_bob"
    alice_username = f"{tag}_alice"
    bob_tok = _signup_and_token(client, email=f"{bob_username}@example.com", username=bob_username)
    alice_tok = _signup_and_token(
        client, email=f"{alice_username}@example.com", username=alice_username
    )
    bob_headers = {"Authorization": f"Bearer {bob_tok}"}
    alice_headers = {"Authorization": f"Bearer {alice_tok}"}

    photo_id = _upload_photo(client, bob_headers, filename="tc129-photo.jpg", caption="A photo")

    oversized_comment = "a" * 5000
    add_response = client.post(
        f"/photos/{photo_id}/comments",
        headers=alice_headers,
        json={"comment": oversized_comment},
    )
    assert add_response.status_code == 422, add_response.text
    message = add_response.text.lower()
    assert "length" in message or "long" in message or "characters" in message, add_response.text

    list_response = client.get(f"/photos/{photo_id}/comments", headers=alice_headers)
    assert list_response.status_code == 200, list_response.text
    comments = list_response.json()["comments"]
    assert not any(c["comment"] == oversized_comment for c in comments), list_response.text


def test_tc130_reject_an_empty_comment(client: TestClient) -> None:
    tag = "tc130"
    bob_username = f"{tag}_bob"
    alice_username = f"{tag}_alice"
    bob_tok = _signup_and_token(client, email=f"{bob_username}@example.com", username=bob_username)
    alice_tok = _signup_and_token(
        client, email=f"{alice_username}@example.com", username=alice_username
    )
    bob_headers = {"Authorization": f"Bearer {bob_tok}"}
    alice_headers = {"Authorization": f"Bearer {alice_tok}"}

    photo_id = _upload_photo(client, bob_headers, filename="tc130-photo.jpg", caption="A photo")

    add_response = client.post(
        f"/photos/{photo_id}/comments",
        headers=alice_headers,
        json={"comment": ""},
    )
    assert add_response.status_code == 422, add_response.text
    message = add_response.text.lower()
    assert "empty" in message, add_response.text

    list_response = client.get(f"/photos/{photo_id}/comments", headers=alice_headers)
    assert list_response.status_code == 200, list_response.text
    comments = list_response.json()["comments"]
    assert not any(c["comment"] == "" for c in comments), list_response.text


def test_tc133_delete_my_own_comment(client: TestClient) -> None:
    tag = "tc133"
    bob_username = f"{tag}_bob"
    alice_username = f"{tag}_alice"
    bob_tok = _signup_and_token(client, email=f"{bob_username}@example.com", username=bob_username)
    alice_tok = _signup_and_token(
        client, email=f"{alice_username}@example.com", username=alice_username
    )
    bob_headers = {"Authorization": f"Bearer {bob_tok}"}
    alice_headers = {"Authorization": f"Bearer {alice_tok}"}

    photo_id = _upload_photo(client, bob_headers, filename="tc133-photo.jpg", caption="A photo")

    add_response = client.post(
        f"/photos/{photo_id}/comments",
        headers=alice_headers,
        json={"comment": "Nice!"},
    )
    assert add_response.status_code == 201, add_response.text
    comment_id = add_response.json()["id"]

    delete_response = client.delete(f"/comments/{comment_id}", headers=alice_headers)
    assert delete_response.status_code == 200, delete_response.text
    assert delete_response.json()["deleted"] is True

    list_response = client.get(f"/photos/{photo_id}/comments", headers=alice_headers)
    assert list_response.status_code == 200, list_response.text
    comments = list_response.json()["comments"]
    assert not any(c["id"] == comment_id for c in comments), list_response.text
    assert not any(c["comment"] == "Nice!" for c in comments), list_response.text


def test_tc134_photo_owner_deletes_a_comment_made_by_someone_else_on_their_own_photo(
    client: TestClient,
) -> None:
    tag = "tc134"
    bob_username = f"{tag}_bob"
    alice_username = f"{tag}_alice"
    bob_tok = _signup_and_token(client, email=f"{bob_username}@example.com", username=bob_username)
    alice_tok = _signup_and_token(
        client, email=f"{alice_username}@example.com", username=alice_username
    )
    bob_headers = {"Authorization": f"Bearer {bob_tok}"}
    alice_headers = {"Authorization": f"Bearer {alice_tok}"}

    photo_id = _upload_photo(client, bob_headers, filename="tc134-photo.jpg", caption="A photo")

    add_response = client.post(
        f"/photos/{photo_id}/comments",
        headers=alice_headers,
        json={"comment": "Cool pic"},
    )
    assert add_response.status_code == 201, add_response.text
    comment_id = add_response.json()["id"]

    delete_response = client.delete(f"/comments/{comment_id}", headers=bob_headers)
    assert delete_response.status_code == 200, delete_response.text
    assert delete_response.json()["deleted"] is True

    list_response = client.get(f"/photos/{photo_id}/comments", headers=bob_headers)
    assert list_response.status_code == 200, list_response.text
    comments = list_response.json()["comments"]
    assert not any(c["id"] == comment_id for c in comments), list_response.text
    assert not any(c["comment"] == "Cool pic" for c in comments), list_response.text


def test_tc135_user_without_permission_cannot_delete_anothers_comment(
    client: TestClient,
) -> None:
    tag = "tc135"
    bob_username = f"{tag}_bob"
    alice_username = f"{tag}_alice"
    carol_username = f"{tag}_carol"
    bob_tok = _signup_and_token(client, email=f"{bob_username}@example.com", username=bob_username)
    alice_tok = _signup_and_token(
        client, email=f"{alice_username}@example.com", username=alice_username
    )
    carol_tok = _signup_and_token(
        client, email=f"{carol_username}@example.com", username=carol_username
    )
    bob_headers = {"Authorization": f"Bearer {bob_tok}"}
    alice_headers = {"Authorization": f"Bearer {alice_tok}"}
    carol_headers = {"Authorization": f"Bearer {carol_tok}"}

    photo_id = _upload_photo(client, bob_headers, filename="tc135-photo.jpg", caption="A photo")

    add_response = client.post(
        f"/photos/{photo_id}/comments",
        headers=alice_headers,
        json={"comment": "Great shot"},
    )
    assert add_response.status_code == 201, add_response.text
    comment_id = add_response.json()["id"]

    delete_response = client.delete(f"/comments/{comment_id}", headers=carol_headers)
    assert delete_response.status_code == 403, delete_response.text

    list_response = client.get(f"/photos/{photo_id}/comments", headers=alice_headers)
    assert list_response.status_code == 200, list_response.text
    comments = list_response.json()["comments"]
    assert any(c["id"] == comment_id for c in comments), list_response.text
    assert any(c["comment"] == "Great shot" for c in comments), list_response.text
