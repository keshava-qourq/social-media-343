"""US-008: Edit my profile.

Integration tests for PATCH /me/profile and PUT /me/avatar, covering AC-018
(a valid JPG/PNG avatar within the size limit and a bio within the length limit are
saved and shown on the profile) and AC-019 (a bio longer than the allowed length is
rejected, with the maximum length stated).

The API spec (frontend/src/api/openapi.json) has no `GET /me` endpoint: the caller's
own profile fields (avatar, bio) are only exposed through `GET /users/{username}`
(`PublicProfileResponse`), and `GET /auth/me` returns only id/email/role
(`CurrentUser`), with no avatar or bio field. So "shows privately (GET /me)" in each
case's expected result is checked here through `GET /auth/me` (confirming the caller
is still signed in) together with `GET /users/{username}` for the actual avatar/bio
values, the only endpoint the spec exposes for those fields. See `risk` in the task
report.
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


def _gif_bytes(size: int) -> bytes:
    """`size` bytes that start like a GIF file."""
    header = b"GIF89a"
    padding = b"\x00" * max(0, size - len(header))
    return header + padding


def _signup_and_login(client: TestClient, *, email: str, username: str) -> None:
    """Sign Mia up and log her in, setting the client's Authorization header."""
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
    tok = login_response.json()["token"]
    client.headers["Authorization"] = f"Bearer {tok}"


def test_tc046_upload_valid_avatar_and_save_valid_bio(client: TestClient) -> None:
    _signup_and_login(client, email="mia.dev@example.com", username="mia_dev")

    avatar_response = client.put(
        "/me/avatar",
        files={"avatar": ("avatar-mia-ok.jpg", _jpeg_bytes(2 * 1024 * 1024), "image/jpeg")},
    )
    assert avatar_response.status_code == 200, avatar_response.text
    avatar_url = avatar_response.json()["avatarUrl"]
    assert avatar_url

    bio_response = client.patch("/me/profile", json={"bio": "Travel photographer based in Lisbon."})
    assert bio_response.status_code == 200, bio_response.text
    assert bio_response.json()["bio"] == "Travel photographer based in Lisbon."

    # The caller is still signed in (the closest the spec's `GET /auth/me` gets to a
    # private "GET /me": it has no avatar or bio field, see module docstring).
    me_response = client.get("/auth/me")
    assert me_response.status_code == 200, me_response.text
    assert me_response.json()["email"] == "mia.dev@example.com"

    public_response = client.get("/users/mia_dev")
    assert public_response.status_code == 200, public_response.text
    public_body = public_response.json()
    assert public_body["avatarUrl"] == avatar_url
    assert public_body["bio"] == "Travel photographer based in Lisbon."


def test_tc047_oversized_avatar_rejected(client: TestClient) -> None:
    _signup_and_login(client, email="mia.dev@example.com", username="mia_dev")

    old_avatar_response = client.put(
        "/me/avatar",
        files={"avatar": ("avatar-mia-old.jpg", _jpeg_bytes(1 * 1024 * 1024), "image/jpeg")},
    )
    assert old_avatar_response.status_code == 200, old_avatar_response.text
    old_avatar_url = old_avatar_response.json()["avatarUrl"]

    big_avatar_response = client.put(
        "/me/avatar",
        files={"avatar": ("avatar-mia-big.jpg", _jpeg_bytes(8 * 1024 * 1024), "image/jpeg")},
    )
    assert big_avatar_response.status_code in (413, 422), big_avatar_response.text
    message = big_avatar_response.text.lower()
    assert "size" in message or "mb" in message or "limit" in message, big_avatar_response.text

    public_response = client.get("/users/mia_dev")
    assert public_response.status_code == 200, public_response.text
    assert public_response.json()["avatarUrl"] == old_avatar_url


def test_tc048_non_jpg_png_avatar_rejected(client: TestClient) -> None:
    _signup_and_login(client, email="mia.dev@example.com", username="mia_dev")

    old_avatar_response = client.put(
        "/me/avatar",
        files={"avatar": ("avatar-mia-old.jpg", _jpeg_bytes(1 * 1024 * 1024), "image/jpeg")},
    )
    assert old_avatar_response.status_code == 200, old_avatar_response.text
    old_avatar_url = old_avatar_response.json()["avatarUrl"]

    gif_response = client.put(
        "/me/avatar",
        files={"avatar": ("avatar-mia.gif", _gif_bytes(1 * 1024 * 1024), "image/gif")},
    )
    assert gif_response.status_code == 422, gif_response.text
    message = gif_response.text.lower()
    assert "jpg" in message or "png" in message or "support" in message, gif_response.text

    public_response = client.get("/users/mia_dev")
    assert public_response.status_code == 200, public_response.text
    assert public_response.json()["avatarUrl"] == old_avatar_url


def test_tc050_bio_exceeding_maximum_length_rejected(client: TestClient) -> None:
    _signup_and_login(client, email="mia.dev@example.com", username="mia_dev")

    initial_bio_response = client.patch("/me/profile", json={"bio": "Hi, I'm Mia."})
    assert initial_bio_response.status_code == 200, initial_bio_response.text

    long_bio = "Lorem ipsum dolor sit amet, consectetur adipiscing elit. " * 9
    long_bio = long_bio[:500]
    assert len(long_bio) == 500

    long_bio_response = client.patch("/me/profile", json={"bio": long_bio})
    assert long_bio_response.status_code == 422, long_bio_response.text
    message = long_bio_response.text.lower()
    assert "160" in message, long_bio_response.text

    public_response = client.get("/users/mia_dev")
    assert public_response.status_code == 200, public_response.text
    assert public_response.json()["bio"] == "Hi, I'm Mia."
