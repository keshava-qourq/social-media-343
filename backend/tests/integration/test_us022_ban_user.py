"""US-022: Ban a user.

Integration tests for POST /admin/users/{id}/ban, covering AC-052 (banning a user ends
their sessions, blocks protected access and hides their profile and photos from the
public API) and AC-053 (a banned account is refused login with a message that the
account is banned).

Each test builds its own user through POST /auth/signup and POST /auth/login (the same
approach test_us021_moderation.py and test_us005_session_security.py took for their
stories), rather than relying on fixed ids such as U-3301 or U-9999 from the test cases
that no endpoint lets a test create directly.
"""

import secrets

from fastapi.testclient import TestClient


def _pw() -> str:
    """A password that meets the stated strength rules: upper, lower, digit, special."""
    return "Aa1!" + secrets.token_urlsafe(12)


def _signup_and_token(client: TestClient, *, email: str, username: str, pw: str) -> str:
    """Sign a new user up and log them in, returning their session token."""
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


def test_tc148_ban_a_user_ends_their_session_and_hides_their_profile_and_photos(
    client: TestClient, admin_client: TestClient
) -> None:
    username = "tc148_maria"
    pw = _pw()
    maria_tok = _signup_and_token(client, email=f"{username}@example.com", username=username, pw=pw)
    maria_headers = {"Authorization": f"Bearer {maria_tok}"}

    before_ban_response = client.get("/auth/me", headers=maria_headers)
    assert before_ban_response.status_code == 200, before_ban_response.text
    maria_id = before_ban_response.json()["id"]

    ban_response = admin_client.post(f"/admin/users/{maria_id}/ban")
    assert ban_response.status_code == 200, ban_response.text
    assert ban_response.json()["banned"] is True

    after_ban_response = client.get("/auth/me", headers=maria_headers)
    assert after_ban_response.status_code == 401, after_ban_response.text

    profile_response = client.get(f"/users/{username}")
    assert profile_response.status_code == 404, profile_response.text

    photos_response = client.get(f"/users/{username}/photos")
    assert photos_response.status_code == 404, photos_response.text


def test_tc149_non_admin_cannot_ban_a_user(client: TestClient, auth_client: TestClient) -> None:
    username = "tc149_maria"
    pw = _pw()
    maria_tok = _signup_and_token(client, email=f"{username}@example.com", username=username, pw=pw)
    maria_headers = {"Authorization": f"Bearer {maria_tok}"}

    maria_id = client.get("/auth/me", headers=maria_headers).json()["id"]

    ban_response = auth_client.post(f"/admin/users/{maria_id}/ban")
    assert ban_response.status_code == 403, ban_response.text

    profile_response = client.get(f"/users/{username}")
    assert profile_response.status_code == 200, profile_response.text
    assert profile_response.json()["username"] == username


def test_tc150_admin_cannot_ban_a_user_that_does_not_exist(admin_client: TestClient) -> None:
    missing_user_id = "U-9999"

    ban_response = admin_client.post(f"/admin/users/{missing_user_id}/ban")

    assert ban_response.status_code == 404, ban_response.text


def test_tc153_banned_users_login_is_refused_with_a_ban_message(
    client: TestClient, admin_client: TestClient
) -> None:
    username = "tc153_noah"
    email = f"{username}@example.com"
    pw = _pw()
    noah_tok = _signup_and_token(client, email=email, username=username, pw=pw)
    noah_headers = {"Authorization": f"Bearer {noah_tok}"}

    noah_id = client.get("/auth/me", headers=noah_headers).json()["id"]

    ban_response = admin_client.post(f"/admin/users/{noah_id}/ban")
    assert ban_response.status_code == 200, ban_response.text

    login_response = client.post("/auth/login", json={"email": email, "password": pw})

    assert login_response.status_code != 200, login_response.text
    assert "token" not in login_response.json()
    assert "ban" in login_response.text.lower()
