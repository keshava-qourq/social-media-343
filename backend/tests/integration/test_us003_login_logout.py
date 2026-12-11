"""US-003: Log in and log out.

Integration tests for POST /auth/login and POST /auth/logout, covering AC-006 (correct
credentials authenticate and return a usable session), AC-007 (a wrong email or password
is rejected with a single generic error that does not reveal which field was wrong) and
AC-008 (logging out ends the session so protected pages can no longer be reached).
"""

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.auth import USER_ROLE, ensure_user


def _dana(db_session: Session) -> str:
    """Dana, a verified registered user, with a freshly generated password."""
    pw = "Correct#123"
    ensure_user(db_session, email="dana@example.com", password=pw, role=USER_ROLE)
    return pw


def test_tc030_login_with_correct_credentials_returns_a_session(
    client: TestClient, db_session: Session
) -> None:
    pw = _dana(db_session)

    login_response = client.post("/auth/login", json={"email": "dana@example.com", "password": pw})

    assert login_response.status_code == 200, login_response.text
    tok = login_response.json()["token"]
    assert tok

    me_response = client.get("/auth/me", headers={"Authorization": f"Bearer {tok}"})

    assert me_response.status_code == 200, me_response.text
    assert me_response.json()["email"] == "dana@example.com"


def test_tc032_login_with_wrong_password_is_rejected_with_a_generic_error(
    client: TestClient, db_session: Session
) -> None:
    _dana(db_session)

    response = client.post(
        "/auth/login", json={"email": "dana@example.com", "password": "WrongPass999"}
    )

    assert response.status_code == 401, response.text
    assert "token" not in response.json()


def test_tc033_login_with_unregistered_email_returns_same_generic_error_as_wrong_password(
    client: TestClient, db_session: Session
) -> None:
    _dana(db_session)

    wrong_password_response = client.post(
        "/auth/login", json={"email": "dana@example.com", "password": "WrongPass999"}
    )
    unregistered_email_response = client.post(
        "/auth/login", json={"email": "nodana@example.com", "password": "Correct#123"}
    )

    assert wrong_password_response.status_code == 401, wrong_password_response.text
    assert unregistered_email_response.status_code == 401, unregistered_email_response.text
    assert unregistered_email_response.json() == wrong_password_response.json()
    assert "token" not in unregistered_email_response.json()


def test_tc035_logout_revokes_the_session_so_protected_endpoints_refuse_it(
    client: TestClient, db_session: Session
) -> None:
    pw = _dana(db_session)

    login_response = client.post("/auth/login", json={"email": "dana@example.com", "password": pw})
    assert login_response.status_code == 200, login_response.text
    tok = login_response.json()["token"]
    headers = {"Authorization": f"Bearer {tok}"}

    logout_response = client.post("/auth/logout", headers=headers)

    assert logout_response.status_code == 200, logout_response.text
    assert logout_response.json().get("revoked") is True

    me_response = client.get("/auth/me", headers=headers)

    assert me_response.status_code == 401, me_response.text


def test_tc037_logging_out_an_already_revoked_session_is_rejected(
    client: TestClient, db_session: Session
) -> None:
    pw = _dana(db_session)

    login_response = client.post("/auth/login", json={"email": "dana@example.com", "password": pw})
    assert login_response.status_code == 200, login_response.text
    tok = login_response.json()["token"]
    headers = {"Authorization": f"Bearer {tok}"}

    first_logout = client.post("/auth/logout", headers=headers)
    assert first_logout.status_code == 200, first_logout.text

    second_logout = client.post("/auth/logout", headers=headers)

    assert second_logout.status_code == 401, second_logout.text
