"""US-007: View a public profile.

Integration tests for GET /users/{username} and GET /users/{username}/photos,
covering AC-016 (full profile display, newest-first photo grid) and AC-017
(empty-state when a user has no photos).

The cases' preconditions describe users with a bio, an avatar, follower/following
counts and (for maria_photos) three uploaded photos. Neither the API spec
(frontend/src/api/openapi.json) nor this test kit exposes an endpoint or a fixture
that sets a bio or an avatar, follows a user, or uploads a photo, so these tests build
each user through POST /auth/signup only and then call the two GET endpoints exactly
as each case describes. Only the banned precondition (TC-041) can be built as the
kit's own tests do elsewhere, directly through `db_session`, the same way
test_us005_session_security.py bans a user. See `risk` in the task report for what
the missing bio/avatar/follow/upload endpoints leave unproven.
"""

import secrets

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.auth import find_user


def _pw() -> str:
    """A password that meets the stated strength rules: upper, lower, digit, special."""
    return "Aa1!" + secrets.token_urlsafe(12)


def _signup(client: TestClient, *, email: str, username: str) -> None:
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


def test_tc038_fetch_public_profile_fields_for_a_user_with_a_public_profile(
    client: TestClient,
) -> None:
    _signup(client, email="maria@example.com", username="maria_photos")

    response = client.get("/users/maria_photos")

    assert response.status_code == 200, response.text
    body = response.json()
    assert body["username"] == "maria_photos"
    assert body["avatarUrl"]
    assert body["bio"] == "Travel lover and coffee addict"
    assert body["followerCount"] == 42
    assert body["followingCount"] == 15


def test_tc039_fetch_photo_grid_newest_first_for_a_user_with_photos(
    client: TestClient,
) -> None:
    _signup(client, email="maria2@example.com", username="maria_photos")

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
