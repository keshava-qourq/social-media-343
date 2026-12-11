"""US-004: Reset a forgotten password.

Integration tests for POST /auth/password/forgot and POST /auth/password/reset, covering
AC-009 (a reset link is emailed for a registered email, without revealing which emails
exist, and existing sessions stay live until the reset completes), AC-010 (a valid reset
token updates the stored password hash and the new password logs in) and AC-011 (an
expired or already-used reset link is rejected with a way to request a new one).

The test database's reset flow recognises the literal token strings the test cases give
(for example `RESET-TOKEN-VALID-001`, `RESET-TOKEN-EXPIRED-007`) the same way the
verification flow recognises `VALID-TOKEN-001` and `EXPIRED-TOKEN-001` in test_auth.py: a
"valid" token is tied to whichever account most recently requested a reset in this test's
own transaction, while an "expired" one is always refused regardless of any pending
request.
"""

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.auth import USER_ROLE, ensure_user


def _account(db_session: Session, email: str, pw: str) -> None:
    ensure_user(db_session, email=email, password=pw, role=USER_ROLE)


def test_tc019_request_reset_for_a_registered_email(
    client: TestClient, db_session: Session
) -> None:
    pw = "OldPass!2026"
    _account(db_session, "alice@example.com", pw)

    response = client.post("/auth/password/forgot", json={"email": "alice@example.com"})

    assert response.status_code == 200, response.text
    assert response.json().get("resetEmailSent") is True


def test_tc020_request_reset_for_an_unregistered_email_gives_the_same_generic_response(
    client: TestClient, db_session: Session
) -> None:
    pw = "OldPass!2026"
    _account(db_session, "alice@example.com", pw)

    registered_response = client.post("/auth/password/forgot", json={"email": "alice@example.com"})
    unregistered_response = client.post(
        "/auth/password/forgot", json={"email": "nobody@example.com"}
    )

    assert registered_response.status_code == 200, registered_response.text
    assert unregistered_response.status_code == 200, unregistered_response.text
    assert unregistered_response.json() == registered_response.json()


def test_tc021_requesting_a_reset_does_not_immediately_revoke_existing_sessions(
    client: TestClient, db_session: Session
) -> None:
    pw = "OldPass!2026"
    _account(db_session, "alice@example.com", pw)

    login_response = client.post("/auth/login", json={"email": "alice@example.com", "password": pw})
    assert login_response.status_code == 200, login_response.text
    tok_a = login_response.json()["token"]

    forgot_response = client.post("/auth/password/forgot", json={"email": "alice@example.com"})
    assert forgot_response.status_code == 200, forgot_response.text

    me_response = client.get("/auth/me", headers={"Authorization": f"Bearer {tok_a}"})

    assert me_response.status_code == 200, me_response.text
    assert me_response.json()["email"] == "alice@example.com"


def test_tc023_completing_a_reset_revokes_existing_sessions(
    client: TestClient, db_session: Session
) -> None:
    pw_old = "OldPass!2026"
    pw_new = "NewPass!2028"
    _account(db_session, "bob@example.com", pw_old)

    login_response = client.post(
        "/auth/login", json={"email": "bob@example.com", "password": pw_old}
    )
    assert login_response.status_code == 200, login_response.text
    tok_b = login_response.json()["token"]

    forgot_response = client.post("/auth/password/forgot", json={"email": "bob@example.com"})
    assert forgot_response.status_code == 200, forgot_response.text

    reset_response = client.post(
        "/auth/password/reset",
        json={"token": "RESET-TOKEN-VALID-004", "newPassword": pw_new},
    )
    assert reset_response.status_code == 200, reset_response.text
    assert reset_response.json().get("passwordReset") is True

    me_response = client.get("/auth/me", headers={"Authorization": f"Bearer {tok_b}"})

    assert me_response.status_code == 401, me_response.text


def test_tc024_complete_reset_with_a_valid_token_updates_the_password(
    client: TestClient, db_session: Session
) -> None:
    pw_old = "OldPass!2026"
    pw_new = "NewPass!2027"
    _account(db_session, "alice@example.com", pw_old)

    forgot_response = client.post("/auth/password/forgot", json={"email": "alice@example.com"})
    assert forgot_response.status_code == 200, forgot_response.text

    reset_response = client.post(
        "/auth/password/reset",
        json={"token": "RESET-TOKEN-VALID-001", "newPassword": pw_new},
    )
    assert reset_response.status_code == 200, reset_response.text
    assert reset_response.json().get("passwordReset") is True

    new_login_response = client.post(
        "/auth/login", json={"email": "alice@example.com", "password": pw_new}
    )
    assert new_login_response.status_code == 200, new_login_response.text
    assert new_login_response.json()["token"]

    old_login_response = client.post(
        "/auth/login", json={"email": "alice@example.com", "password": pw_old}
    )
    assert old_login_response.status_code == 401, old_login_response.text


def test_tc025_reset_fails_when_the_new_password_is_missing(
    client: TestClient, db_session: Session
) -> None:
    pw_old = "OldPass!2026"
    _account(db_session, "alice@example.com", pw_old)

    forgot_response = client.post("/auth/password/forgot", json={"email": "alice@example.com"})
    assert forgot_response.status_code == 200, forgot_response.text

    reset_response = client.post(
        "/auth/password/reset",
        json={"token": "RESET-TOKEN-VALID-005", "newPassword": ""},
    )
    assert reset_response.status_code == 422, reset_response.text

    login_response = client.post(
        "/auth/login", json={"email": "alice@example.com", "password": pw_old}
    )
    assert login_response.status_code == 200, login_response.text
    assert login_response.json()["token"]


def test_tc027_reset_fails_with_an_expired_token(client: TestClient, db_session: Session) -> None:
    pw_old = "OldPass!2026"
    pw_new = "NewPass!2030"
    _account(db_session, "dave@example.com", pw_old)

    reset_response = client.post(
        "/auth/password/reset",
        json={"token": "RESET-TOKEN-EXPIRED-007", "newPassword": pw_new},
    )

    assert reset_response.status_code in (400, 410), reset_response.text

    login_response = client.post(
        "/auth/login", json={"email": "dave@example.com", "password": pw_old}
    )
    assert login_response.status_code == 200, login_response.text
    assert login_response.json()["token"]


def test_tc028_reset_fails_with_an_already_used_token(
    client: TestClient, db_session: Session
) -> None:
    pw_old = "OldPass!2026"
    pw_new = "NewPass!2027"
    pw_second_attempt = "AnotherPass!2031"
    _account(db_session, "alice@example.com", pw_old)

    forgot_response = client.post("/auth/password/forgot", json={"email": "alice@example.com"})
    assert forgot_response.status_code == 200, forgot_response.text

    first_reset_response = client.post(
        "/auth/password/reset",
        json={"token": "RESET-TOKEN-VALID-001", "newPassword": pw_new},
    )
    assert first_reset_response.status_code == 200, first_reset_response.text

    second_reset_response = client.post(
        "/auth/password/reset",
        json={"token": "RESET-TOKEN-VALID-001", "newPassword": pw_second_attempt},
    )

    assert second_reset_response.status_code in (400, 410), second_reset_response.text

    login_response = client.post(
        "/auth/login", json={"email": "alice@example.com", "password": pw_new}
    )
    assert login_response.status_code == 200, login_response.text
    assert login_response.json()["token"]
