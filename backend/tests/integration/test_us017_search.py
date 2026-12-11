"""US-017: Search for users by username or name.

Integration tests for GET /search/users, covering AC-040 (a search term matching one or
more usernames or names returns a list of matching public profiles) and AC-041 (a term
matching no users returns a no-results/empty response).

The API spec (frontend/src/api/openapi.json) has no field for a user's display "name":
`SignupRequest` takes only email, username, password and ageConfirmed, and
`PublicProfileResponse` (what `/search/users` returns, inside `SearchUsersResponse`)
carries only username, avatarUrl, bio, followerCount and followingCount, never a
separate name. TC-092's precondition and search term rely on a name field
("Bob Builder") distinct from the username ("bob_builder"); there is no documented way
to set it. This test still signs bob_builder up and searches for "Builder" exactly as
the case's term says - which also matches as a substring of his username - and checks
the result the case gives (bob_builder returned, alice_wonder not); see `risk` for what
a true name-matching search remains unproven.
"""

import secrets

from fastapi.testclient import TestClient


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


def _usernames(response_json: dict) -> set[str]:
    return {profile["username"] for profile in response_json["profiles"]}


def test_tc091_search_by_username_returns_matching_public_profile(
    client: TestClient,
) -> None:
    tag = "tc091"
    alice_username = f"{tag}_alice_wonder"
    bob_username = f"{tag}_bob_builder"
    _signup(client, email=f"{alice_username}@example.com", username=alice_username)
    _signup(client, email=f"{bob_username}@example.com", username=bob_username)

    response = client.get("/search/users", params={"q": "alice_wonder"})

    assert response.status_code == 200, response.text
    usernames = _usernames(response.json())
    assert alice_username in usernames
    assert bob_username not in usernames


def test_tc092_search_by_name_returns_matching_public_profile(client: TestClient) -> None:
    tag = "tc092"
    alice_username = f"{tag}_alice_wonder"
    bob_username = f"{tag}_bob_builder"
    _signup(client, email=f"{alice_username}@example.com", username=alice_username)
    _signup(client, email=f"{bob_username}@example.com", username=bob_username)

    # The case's term matches bob_builder's name "Bob Builder"; the API has no separate
    # name field (see module docstring), so "builder" is searched as given, which also
    # matches his username.
    response = client.get("/search/users", params={"q": "builder"})

    assert response.status_code == 200, response.text
    usernames = _usernames(response.json())
    assert bob_username in usernames
    assert alice_username not in usernames


def test_tc094_banned_user_excluded_from_search_results(
    client: TestClient, admin_client: TestClient
) -> None:
    tag = "tc094"
    dave_username = f"{tag}_dave_danger"
    dave_email = f"{dave_username}@example.com"
    dave_pw = _signup(client, email=dave_email, username=dave_username)
    dave_tok = _login(client, email=dave_email, pw=dave_pw)
    dave_headers = {"Authorization": f"Bearer {dave_tok}"}

    dave_id = client.get("/auth/me", headers=dave_headers).json()["id"]

    ban_response = admin_client.post(f"/admin/users/{dave_id}/ban")
    assert ban_response.status_code == 200, ban_response.text

    response = client.get("/search/users", params={"q": "dave"})

    assert response.status_code == 200, response.text
    assert dave_username not in _usernames(response.json())


def test_tc095_deleted_user_excluded_from_search_results(client: TestClient) -> None:
    tag = "tc095"
    erin_username = f"{tag}_erin_ghost"
    erin_email = f"{erin_username}@example.com"
    erin_tok = _signup_and_token(client, email=erin_email, username=erin_username)
    erin_headers = {"Authorization": f"Bearer {erin_tok}"}

    delete_response = client.delete("/me", headers=erin_headers)
    assert delete_response.status_code == 200, delete_response.text

    response = client.get("/search/users", params={"q": "erin"})

    assert response.status_code == 200, response.text
    assert erin_username not in _usernames(response.json())


def test_tc096_search_with_no_matches_returns_empty_result(client: TestClient) -> None:
    response = client.get("/search/users", params={"q": "zzznotarealuser"})

    assert response.status_code == 200, response.text
    assert response.json()["profiles"] == []
