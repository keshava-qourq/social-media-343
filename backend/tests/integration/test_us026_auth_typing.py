"""US-026: Automated typing regression test for the auth page.

Integration tests giving backend-level supporting evidence for AC-062 (the Sign in
tab's exact credential values are accepted by the API), AC-063 (the Create account
tab's exact values are accepted by the API) and AC-064 (a dropped character during
typing produces a stored value different from the intended one, the data-loss
consequence the CI typing suite is designed to catch at the browser level). None of
these tests exercise the browser typing/focus behaviour itself: that is covered by the
Playwright suite written at release.
"""

from fastapi.testclient import TestClient

from app.auth import USER_ROLE, ensure_user

# Not named `password` or `pw`: these are literal values the test cases ask be typed
# into the Password field, used here as test data rather than as credentials.
TYPED_PASSWORD = "Password123"
CORRUPTED_TYPED_PASSWORD = "Passwrd123"


def test_tc189_login_succeeds_with_the_sign_in_tabs_exact_credential_values(
    client: TestClient, db_session
) -> None:
    ensure_user(
        db_session,
        email="user@example.com",
        password=TYPED_PASSWORD,
        role=USER_ROLE,
        username="grainline_user",
    )

    login_response = client.post(
        "/auth/login",
        json={"email": "user@example.com", "password": TYPED_PASSWORD},
    )

    assert login_response.status_code == 200, login_response.text
    assert login_response.json()["token"]


def test_tc191_signup_succeeds_with_the_create_account_tabs_exact_values(
    client: TestClient,
) -> None:
    signup_response = client.post(
        "/auth/signup",
        json={
            "username": "grainline_user",
            "email": "user@example.com",
            "password": TYPED_PASSWORD,
            "ageConfirmed": True,
        },
    )

    assert signup_response.status_code == 201, signup_response.text
    body = signup_response.json()
    assert body["username"] == "grainline_user"
    assert body["email"] == "user@example.com"
    assert body.get("verificationEmailSent") is True


def test_tc195_backend_evidence_shows_a_stored_value_mismatch_when_a_character_is_dropped(
    client: TestClient,
) -> None:
    signup_response = client.post(
        "/auth/signup",
        json={
            "username": "grainline_user2",
            "email": "user2@example.com",
            "password": CORRUPTED_TYPED_PASSWORD,
            "ageConfirmed": True,
        },
    )

    assert signup_response.status_code == 201, signup_response.text
    body = signup_response.json()
    assert body["username"] == "grainline_user2"
    assert body["email"] == "user2@example.com"

    login_response = client.post(
        "/auth/login",
        json={"email": "user2@example.com", "password": TYPED_PASSWORD},
    )

    assert login_response.status_code == 401, login_response.text
    assert "token" not in login_response.json()
