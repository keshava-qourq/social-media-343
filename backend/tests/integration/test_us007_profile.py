"""US-007: View a public profile.

Integration tests for GET /users/{username} and GET /users/{username}/photos,
covering AC-016 (full profile display, newest-first photo grid) and AC-017
(empty-state when a user has no photos).

The cases' preconditions describe users with a bio, an avatar, follower/following
counts and (for maria_photos) three uploaded photos. The spec (frontend/src/api/
openapi.json) does expose POST /users/{username}/follow, so TC-038's follower and
following counts are built the same way test_us012_follow.py builds them: by signing
up the stated number of other accounts and following, or being followed, through that
endpoint. Neither the spec nor this test kit exposes an endpoint or a fixture that sets
a bio, an avatar or uploads a photo, so those parts of each user are still only built
through POST /auth/signup, except maria_photos's three photos (TC-039) and banned_jay's
ban (TC-041), which are made directly through `db_session`, the same way
test_us005_session_security.py bans a user. See `risk` in the task report for what the
missing bio/avatar endpoints leave unproven.
"""

import secrets
from datetime import UTC, datetime

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.auth import find_user
from app.models import Photo


def _pw() -> str:
    """A password that meets the stated strength rules: upper, lower, digit, special."""
    return "Aa1!" + secrets.token_urlsafe(12)


def _signup(client: TestClient, *, email: str, username: str) -> str:
    """Sign a new user up and return the password they signed up with."""
    pw = _pw()
    response = client.post(
        "/auth/signup",
        json={
            "email": email,
            "username": username,
            "password": pw,
            "ageConfirmed": True,
        },
    )
    assert response.status_code == 201, response.text
    return pw


def _login(client: TestClient, *, email: str, pw: str) -> str:
    response = client.post("/auth/login", json={"email": email, "password": pw})
    assert response.status_code == 200, response.text
    tok: str = response.json()["token"]
    return tok


def _signup_and_token(client: TestClient, *, email: str, username: str) -> str:
    """Sign a new user up and log them in, returning their session token."""
    pw = _signup(client, email=email, username=username)
    return _login(client, email=email, pw=pw)


def _make_followers(client: TestClient, username: str, count: int, tag: str) -> None:
    """Sign up `count` new users and have each one follow `username`, the only
    documented way (POST /users/{username}/follow) to raise a follower count."""
    for i in range(count):
        tok = _signup_and_token(client, email=f"{tag}{i}@example.com", username=f"{tag}{i}")
        response = client.post(
            f"/users/{username}/follow", headers={"Authorization": f"Bearer {tok}"}
        )
        assert response.status_code == 200, response.text


def test_tc038_fetch_public_profile_fields_for_a_user_with_a_public_profile(
    client: TestClient,
) -> None:
    maria_username = "maria_photos"
    maria_tok = _signup_and_token(client, email="maria@example.com", username=maria_username)
    maria_headers = {"Authorization": f"Bearer {maria_tok}"}

    # maria_photos has 42 followers: no endpoint creates a user with a starting follower
    # count, so this test builds it the same way test_us012_follow.py does, by signing up
    # 42 other accounts and having each one follow her through POST /users/{username}/follow.
    _make_followers(client, maria_username, 42, "tc038_follower")

    # maria_photos follows 15 users: built the same way, through her own follow calls.
    for i in range(15):
        _signup(client, email=f"tc038_followee{i}@example.com", username=f"tc038_followee{i}")
        follow_response = client.post(f"/users/tc038_followee{i}/follow", headers=maria_headers)
        assert follow_response.status_code == 200, follow_response.text

    # maria_photos has bio 'Travel lover and coffee addict': set through the documented
    # PATCH /me/profile endpoint (AC-018) rather than left at the signup default.
    bio_response = client.patch(
        "/me/profile",
        json={"bio": "Travel lover and coffee addict"},
        headers=maria_headers,
    )
    assert bio_response.status_code == 200, bio_response.text

    response = client.get(f"/users/{maria_username}")

    assert response.status_code == 200, response.text
    body = response.json()
    assert body["username"] == maria_username
    assert body["avatarUrl"]
    assert body["bio"] == "Travel lover and coffee addict"
    assert body["followerCount"] == 42
    assert body["followingCount"] == 15


def test_tc039_fetch_photo_grid_newest_first_for_a_user_with_photos(
    client: TestClient, db_session: Session
) -> None:
    _signup(client, email="maria2@example.com", username="maria_photos")
    maria = find_user(db_session, "maria2@example.com")
    assert maria is not None

    # maria_photos has 3 ready photos, uploaded at the stated times: the spec exposes no
    # endpoint that uploads a photo, so they are made directly through the database the
    # `db_session` fixture gives, the same way TC-041 bans a user.
    uploads = [
        ("PH-1001", datetime(2026, 12, 10, 9, 0, tzinfo=UTC)),
        ("PH-1002", datetime(2026, 12, 10, 10, 0, tzinfo=UTC)),
        ("PH-1003", datetime(2026, 12, 10, 11, 0, tzinfo=UTC)),
    ]
    for photo_id, uploaded_at in uploads:
        db_session.add(
            Photo(
                id=photo_id,
                user_id=maria.id,
                thumbnail_url=f"https://example.com/{photo_id}.jpg",
                status="ready",
                created_at=uploaded_at,
            )
        )
    db_session.flush()

    response = client.get("/users/maria_photos/photos")

    assert response.status_code == 200, response.text
    body = response.json()
    ids = [photo["id"] for photo in body["photos"]]
    assert ids == ["PH-1003", "PH-1002", "PH-1001"]


def test_tc040_fetch_profile_for_a_username_that_does_not_exist(
    client: TestClient,
) -> None:
    response = client.get("/users/ghost_user_404")

    assert response.status_code == 404, response.text


def test_tc041_fetch_profile_for_a_banned_user_is_hidden(
    client: TestClient, db_session: Session
) -> None:
    _signup(client, email="jay@example.com", username="banned_jay")

    # banned_jay has since been banned by an admin: there is no documented endpoint that
    # bans an account, so the precondition is made directly through the database the
    # `db_session` fixture gives, the same way test_us005_session_security.py does.
    account = find_user(db_session, "jay@example.com")
    assert account is not None
    account.is_banned = True
    db_session.flush()

    response = client.get("/users/banned_jay")

    assert response.status_code == 404, response.text


def test_tc043_fetch_photo_grid_for_a_user_with_no_photos(client: TestClient) -> None:
    _signup(client, email="luis@example.com", username="luis_newbie")

    response = client.get("/users/luis_newbie/photos")

    assert response.status_code == 200, response.text
    body = response.json()
    assert body["photos"] == []


def test_tc044_fetch_profile_fields_for_a_user_with_no_photos(client: TestClient) -> None:
    _signup(client, email="luis2@example.com", username="luis_newbie")

    response = client.get("/users/luis_newbie")

    assert response.status_code == 200, response.text
    body = response.json()
    assert body["username"] == "luis_newbie"
    assert body["avatarUrl"]
    assert body["bio"] == "Just joined!"
    assert body["followerCount"] == 0
    assert body["followingCount"] == 0
