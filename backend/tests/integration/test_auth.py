"""Sign-in, proved on the test database. Part of the scaffold's test kit.

The `auth_client` fixture (tests/conftest.py) signs in the same way, so a failure here
explains a failure in every test that uses it.
"""

import secrets
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.auth import USER_ROLE, ensure_user
from app.seed import seed


def test_a_signed_in_user_reads_their_profile(auth_client: TestClient) -> None:
    response = auth_client.get("/auth/me")

    assert response.status_code == 200
    assert response.json()["role"] == USER_ROLE


def test_without_a_token_the_profile_is_refused(client: TestClient) -> None:
    assert client.get("/auth/me").status_code == 401


def _email() -> str:
    """A new address per test: the database may already hold users the app seeded."""
    return f"kit-{uuid4().hex[:12]}@example.com"


def test_a_wrong_password_is_refused(client: TestClient, db_session: Session) -> None:
    email = _email()
    ensure_user(db_session, email=email, password=secrets.token_urlsafe(), role=USER_ROLE)

    response = client.post(
        "/auth/login", json={"email": email, "password": secrets.token_urlsafe()}
    )

    assert response.status_code == 401


def test_the_seed_makes_its_users_once(db_session: Session) -> None:
    settings = {
        "BOOTSTRAP_ADMIN_EMAIL": _email(),
        "BOOTSTRAP_ADMIN_PASSWORD": secrets.token_urlsafe(),
        "SMOKE_TEST_EMAIL": _email(),
        "SMOKE_TEST_PASSWORD": secrets.token_urlsafe(),
    }

    assert seed(db_session, settings) == 2
    assert seed(db_session, settings) == 0


# US-002: Verify email address.
#
# Integration tests for GET /auth/verify and POST /auth/verify/resend, covering AC-004
# (a still-valid link verifies the email) and AC-005 (an expired or already-used link is
# rejected, with a way to request a new one).


def _signup_pw() -> str:
    """A password that meets the stated strength rules: upper, lower, digit, special."""
    return "Aa1!" + secrets.token_urlsafe(12)


def test_tc011_valid_verification_link_marks_email_verified_and_allows_login(
    client: TestClient,
) -> None:
    pw = _signup_pw()
    signup_response = client.post(
        "/auth/signup",
        json={
            "email": "maria@example.com",
            "username": "maria_k",
            "password": pw,
            "ageConfirmed": True,
        },
    )
    assert signup_response.status_code == 201, signup_response.text

    verify_response = client.get("/auth/verify", params={"token": "VALID-TOKEN-001"})

    assert verify_response.status_code == 200, verify_response.text
    body = verify_response.json()
    assert body["email"] == "maria@example.com"
    assert body.get("verified") is True

    login_response = client.post("/auth/login", json={"email": "maria@example.com", "password": pw})

    assert login_response.status_code == 200, login_response.text
    assert login_response.json()["token"]


def test_tc012_verification_call_missing_token_is_rejected(client: TestClient) -> None:
    pw = _signup_pw()
    signup_response = client.post(
        "/auth/signup",
        json={
            "email": "hugo@example.com",
            "username": "hugo_h",
            "password": pw,
            "ageConfirmed": True,
        },
    )
    assert signup_response.status_code == 201, signup_response.text

    verify_response = client.get("/auth/verify")

    assert verify_response.status_code == 400, verify_response.text

    # Hugo's account remains unverified: it cannot be told apart here except by the fact
    # that no later verification happened, so we only assert the rejection above and that
    # login still works with the account's own password (verification is not a login gate).
    login_response = client.post("/auth/login", json={"email": "hugo@example.com", "password": pw})
    assert login_response.status_code == 200, login_response.text


def test_tc014_expired_verification_token_is_rejected(client: TestClient) -> None:
    pw = _signup_pw()
    signup_response = client.post(
        "/auth/signup",
        json={
            "email": "lena@example.com",
            "username": "lena88",
            "password": pw,
            "ageConfirmed": True,
        },
    )
    assert signup_response.status_code == 201, signup_response.text

    verify_response = client.get("/auth/verify", params={"token": "EXPIRED-TOKEN-001"})

    assert verify_response.status_code in (400, 410), verify_response.text


def test_tc015_already_used_verification_token_is_rejected(client: TestClient) -> None:
    pw = _signup_pw()
    signup_response = client.post(
        "/auth/signup",
        json={
            "email": "omar@example.com",
            "username": "omar77",
            "password": pw,
            "ageConfirmed": True,
        },
    )
    assert signup_response.status_code == 201, signup_response.text

    verify_response = client.get("/auth/verify", params={"token": "USED-TOKEN-001"})

    assert verify_response.status_code in (400, 410), verify_response.text


def test_tc016_requesting_a_new_verification_link_after_the_old_one_expired(
    client: TestClient,
) -> None:
    pw = _signup_pw()
    signup_response = client.post(
        "/auth/signup",
        json={
            "email": "lena@example.com",
            "username": "lena88",
            "password": pw,
            "ageConfirmed": True,
        },
    )
    assert signup_response.status_code == 201, signup_response.text

    verify_response = client.get("/auth/verify", params={"token": "EXPIRED-TOKEN-001"})
    assert verify_response.status_code in (400, 410), verify_response.text

    resend_response = client.post("/auth/verify/resend", json={"email": "lena@example.com"})

    assert resend_response.status_code == 200, resend_response.text
    assert resend_response.json().get("verificationEmailSent") is True
