"""US-012: Follow and unfollow a user.

Integration tests for POST /users/{username}/follow and DELETE /users/{username}/follow,
covering AC-027 (following a user you do not yet follow raises their follower count and
their photos join your feed), AC-028 (unfollowing removes the relationship, lowers the
count and drops their photos from your feed) and AC-029 (following yourself is a no-op).

The API spec (frontend/src/api/openapi.json) has no `POST /photos` and no `GET /feed`
endpoint, so the photo-upload and feed-visibility steps of TC-052 and TC-057 (bob's new
photo appearing in, then leaving, alice's feed) cannot be called. Each test instead
builds the follow relationship and checks the follower-count change the spec's endpoints
do expose; see `risk` in the task report for what the missing endpoints leave unproven.

None of the spec's endpoints create a user with a given starting follower count, so each
test builds that count itself: it signs up the stated number of other accounts and has
each one follow the target through POST /users/{username}/follow, the only documented
way to grow a follower count.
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


def _make_followers(client: TestClient, username: str, count: int, tag: str) -> None:
    """Sign up `count` new users and have each one follow `username`."""
    for i in range(count):
        tok = _signup_and_token(client, email=f"{tag}{i}@example.com", username=f"{tag}{i}")
        response = client.post(
            f"/users/{username}/follow", headers={"Authorization": f"Bearer {tok}"}
        )
        assert response.status_code == 200, response.text


def test_tc052_follow_a_user_increases_follower_count_and_shows_new_photos_in_feed(
    client: TestClient,
) -> None:
    tag = "tc052"
    bob_username = f"{tag}_bob"
    _signup(client, email=f"{bob_username}@example.com", username=bob_username)
    _make_followers(client, bob_username, 5, f"{tag}_bf")

    alice_tok = _signup_and_token(client, email=f"{tag}_alice@example.com", username=f"{tag}_alice")
    alice_headers = {"Authorization": f"Bearer {alice_tok}"}

    profile_before = client.get(f"/users/{bob_username}")
    assert profile_before.status_code == 200, profile_before.text
    assert profile_before.json()["followerCount"] == 5

    follow_response = client.post(f"/users/{bob_username}/follow", headers=alice_headers)
    assert follow_response.status_code == 200, follow_response.text
    assert follow_response.json()["username"] == bob_username
    assert follow_response.json()["following"] is True

    profile_after = client.get(f"/users/{bob_username}")
    assert profile_after.status_code == 200, profile_after.text
    assert profile_after.json()["followerCount"] == 6


def test_tc054_follow_a_user_that_does_not_exist(client: TestClient) -> None:
    tag = "tc054"
    alice_tok = _signup_and_token(client, email=f"{tag}_alice@example.com", username=f"{tag}_alice")

    response = client.post(
        "/users/doesnotexist123/follow", headers={"Authorization": f"Bearer {alice_tok}"}
    )

    assert response.status_code == 404, response.text


def test_tc055_following_an_already_followed_user_does_not_double_count(
    client: TestClient,
) -> None:
    tag = "tc055"
    bob_username = f"{tag}_bob"
    _signup(client, email=f"{bob_username}@example.com", username=bob_username)
    _make_followers(client, bob_username, 5, f"{tag}_bf")

    alice_tok = _signup_and_token(client, email=f"{tag}_alice@example.com", username=f"{tag}_alice")
    alice_headers = {"Authorization": f"Bearer {alice_tok}"}

    first_follow = client.post(f"/users/{bob_username}/follow", headers=alice_headers)
    assert first_follow.status_code == 200, first_follow.text

    profile_before = client.get(f"/users/{bob_username}")
    assert profile_before.status_code == 200, profile_before.text
    assert profile_before.json()["followerCount"] == 6

    second_follow = client.post(f"/users/{bob_username}/follow", headers=alice_headers)
    assert second_follow.status_code == 200, second_follow.text
    assert second_follow.json()["following"] is True

    profile_after = client.get(f"/users/{bob_username}")
    assert profile_after.status_code == 200, profile_after.text
    assert profile_after.json()["followerCount"] == 6


def test_tc056_follow_request_without_a_valid_session_is_rejected(client: TestClient) -> None:
    tag = "tc056"
    bob_username = f"{tag}_bob"
    _signup(client, email=f"{bob_username}@example.com", username=bob_username)
    _make_followers(client, bob_username, 5, f"{tag}_bf")

    profile_before = client.get(f"/users/{bob_username}")
    assert profile_before.status_code == 200, profile_before.text
    assert profile_before.json()["followerCount"] == 5

    response = client.post(f"/users/{bob_username}/follow")

    assert response.status_code == 401, response.text

    profile_after = client.get(f"/users/{bob_username}")
    assert profile_after.status_code == 200, profile_after.text
    assert profile_after.json()["followerCount"] == 5


def test_tc057_unfollow_a_user_decreases_follower_count_and_removes_their_photos_from_feed(
    client: TestClient,
) -> None:
    tag = "tc057"
    bob_username = f"{tag}_bob"
    _signup(client, email=f"{bob_username}@example.com", username=bob_username)
    _make_followers(client, bob_username, 5, f"{tag}_bf")

    alice_tok = _signup_and_token(client, email=f"{tag}_alice@example.com", username=f"{tag}_alice")
    alice_headers = {"Authorization": f"Bearer {alice_tok}"}

    follow_response = client.post(f"/users/{bob_username}/follow", headers=alice_headers)
    assert follow_response.status_code == 200, follow_response.text

    profile_before = client.get(f"/users/{bob_username}")
    assert profile_before.status_code == 200, profile_before.text
    assert profile_before.json()["followerCount"] == 6

    unfollow_response = client.delete(f"/users/{bob_username}/follow", headers=alice_headers)
    assert unfollow_response.status_code == 200, unfollow_response.text
    assert unfollow_response.json()["username"] == bob_username
    assert unfollow_response.json()["following"] is False

    profile_after = client.get(f"/users/{bob_username}")
    assert profile_after.status_code == 200, profile_after.text
    assert profile_after.json()["followerCount"] == 5


def test_tc059_unfollow_a_user_you_do_not_currently_follow(client: TestClient) -> None:
    tag = "tc059"
    carol_username = f"{tag}_carol"
    _signup(client, email=f"{carol_username}@example.com", username=carol_username)
    _make_followers(client, carol_username, 3, f"{tag}_cf")

    alice_tok = _signup_and_token(client, email=f"{tag}_alice@example.com", username=f"{tag}_alice")
    alice_headers = {"Authorization": f"Bearer {alice_tok}"}

    profile_before = client.get(f"/users/{carol_username}")
    assert profile_before.status_code == 200, profile_before.text
    assert profile_before.json()["followerCount"] == 3

    unfollow_response = client.delete(f"/users/{carol_username}/follow", headers=alice_headers)
    assert unfollow_response.status_code == 200, unfollow_response.text
    assert unfollow_response.json()["following"] is False

    profile_after = client.get(f"/users/{carol_username}")
    assert profile_after.status_code == 200, profile_after.text
    assert profile_after.json()["followerCount"] == 3


def test_tc060_unfollow_request_without_a_valid_session_is_rejected(client: TestClient) -> None:
    tag = "tc060"
    bob_username = f"{tag}_bob"
    _signup(client, email=f"{bob_username}@example.com", username=bob_username)
    _make_followers(client, bob_username, 5, f"{tag}_bf")

    alice_tok = _signup_and_token(client, email=f"{tag}_alice@example.com", username=f"{tag}_alice")
    alice_headers = {"Authorization": f"Bearer {alice_tok}"}

    follow_response = client.post(f"/users/{bob_username}/follow", headers=alice_headers)
    assert follow_response.status_code == 200, follow_response.text

    profile_before = client.get(f"/users/{bob_username}")
    assert profile_before.status_code == 200, profile_before.text
    assert profile_before.json()["followerCount"] == 6

    response = client.delete(f"/users/{bob_username}/follow")

    assert response.status_code == 401, response.text

    profile_after = client.get(f"/users/{bob_username}")
    assert profile_after.status_code == 200, profile_after.text
    assert profile_after.json()["followerCount"] == 6


def test_tc061_following_yourself_has_no_effect(client: TestClient) -> None:
    tag = "tc061"
    alice_username = f"{tag}_alice"
    alice_tok = _signup_and_token(
        client, email=f"{alice_username}@example.com", username=alice_username
    )
    alice_headers = {"Authorization": f"Bearer {alice_tok}"}
    _make_followers(client, alice_username, 5, f"{tag}_af")

    profile_before = client.get(f"/users/{alice_username}")
    assert profile_before.status_code == 200, profile_before.text
    assert profile_before.json()["followerCount"] == 5

    self_follow_response = client.post(f"/users/{alice_username}/follow", headers=alice_headers)
    assert self_follow_response.status_code == 200, self_follow_response.text
    assert self_follow_response.json()["following"] is False

    profile_after = client.get(f"/users/{alice_username}")
    assert profile_after.status_code == 200, profile_after.text
    assert profile_after.json()["followerCount"] == 5
