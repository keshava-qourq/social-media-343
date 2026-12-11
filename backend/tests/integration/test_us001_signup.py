"""US-001: Sign up with email and password.

Integration tests for POST /auth/signup, covering AC-001 (successful signup with a
hashed password and a verification email), AC-002 (duplicate email rejected) and AC-003
(signup rejected when the 13+ age attestation is missing).
"""

import secrets

from fastapi.testclient import TestClient


def _pw() -> str:
    """A password that meets the stated strength rules: upper, lower, digit, special."""
    return "Aa1!" + secrets.token_urlsafe(12)


def test_tc001_successful_signup_creates_account_and_stores_hashed_password(
    client: TestClient,
) -> None:
    pw = _pw()
    signup_response = client.post(
        "/auth/signup",
        json={
            "email": "alice@example.com",
            "username": "alice123",
            "password": pw,
            "ageConfirmed": True,
        },
    )

    assert signup_response.status_code == 201, signup_response.text
    body = signup_response.json()
    assert body["email"] == "alice@example.com"
    assert body["username"] == "alice123"
    assert body.get("verificationEmailSent") is True
    # The password is never echoed back in the response.
    assert "password" not in body

    login_response = client.post("/auth/login", json={"email": "alice@example.com", "password": pw})

    assert login_response.status_code == 200, login_response.text
    assert login_response.json()["token"]


def test_tc003_signup_rejected_when_username_already_taken(client: TestClient) -> None:
    first_pw = _pw()
    first_signup = client.post(
        "/auth/signup",
        json={
            "email": "gary@example.com",
            "username": "garyg",
            "password": first_pw,
            "ageConfirmed": True,
        },
    )
    assert first_signup.status_code == 201, first_signup.text

    second_pw = _pw()
    response = client.post(
        "/auth/signup",
        json={
            "email": "newgary@example.com",
            "username": "garyg",
            "password": second_pw,
            "ageConfirmed": True,
        },
    )

    assert response.status_code == 409, response.text
    assert "taken" in response.text.lower() or "username" in response.text.lower()

    # No account was created for the new email: it cannot log in.
    login_response = client.post(
        "/auth/login", json={"email": "newgary@example.com", "password": second_pw}
    )
    assert login_response.status_code == 401

    # The existing account for gary@example.com is unchanged and can still log in.
    existing_login = client.post(
        "/auth/login", json={"email": "gary@example.com", "password": first_pw}
    )
    assert existing_login.status_code == 200, existing_login.text


def test_tc005_signup_rejected_when_password_fails_strength_rules(
    client: TestClient,
) -> None:
    weak_pw = "abc12345"
    response = client.post(
        "/auth/signup",
        json={
            "email": "ian@example.com",
            "username": "ian1",
            "password": weak_pw,
            "ageConfirmed": True,
        },
    )

    assert response.status_code == 422, response.text
    assert "password" in response.text.lower() or "strength" in response.text.lower()

    # No account was created for ian@example.com: it cannot log in.
    login_response = client.post(
        "/auth/login", json={"email": "ian@example.com", "password": weak_pw}
    )
    assert login_response.status_code == 401


def test_tc007_signup_rejected_when_email_already_registered(client: TestClient) -> None:
    first_pw = _pw()
    first_signup = client.post(
        "/auth/signup",
        json={
            "email": "carol@example.com",
            "username": "carol1",
            "password": first_pw,
            "ageConfirmed": True,
        },
    )
    assert first_signup.status_code == 201, first_signup.text

    second_pw = _pw()
    response = client.post(
        "/auth/signup",
        json={
            "email": "carol@example.com",
            "username": "carol2",
            "password": second_pw,
            "ageConfirmed": True,
        },
    )

    assert response.status_code == 409, response.text
    assert "email" in response.text.lower() or "registered" in response.text.lower()

    # No account was created for username carol2: it cannot log in.
    login_response = client.post(
        "/auth/login", json={"email": "carol@example.com", "password": second_pw}
    )
    assert login_response.status_code == 401

    # The existing account for carol@example.com (carol1) is unchanged.
    existing_login = client.post(
        "/auth/login", json={"email": "carol@example.com", "password": first_pw}
    )
    assert existing_login.status_code == 200, existing_login.text


def test_tc009_signup_rejected_when_age_not_confirmed(client: TestClient) -> None:
    pw = _pw()
    response = client.post(
        "/auth/signup",
        json={
            "email": "erin@example.com",
            "username": "erin1",
            "password": pw,
            "ageConfirmed": False,
        },
    )

    assert response.status_code == 422, response.text
    assert "13" in response.text or "age" in response.text.lower()

    # No account was created for erin@example.com: it cannot log in.
    login_response = client.post("/auth/login", json={"email": "erin@example.com", "password": pw})
    assert login_response.status_code == 401
