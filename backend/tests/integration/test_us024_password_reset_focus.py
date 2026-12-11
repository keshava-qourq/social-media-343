"""US-024: Fix input focus loss on the password reset form.

Integration tests for POST /auth/password/forgot, POST /auth/password/reset and
POST /auth/login, covering AC-058 (the full, exact password a user types continuously
reaches the API and is accepted) and the API-checkable part of AC-059 (a password with a
repeated pattern of special characters is stored and authenticated without truncation).

AC-059's Then also claims facts about the component tree (no input defined inside another
component's render function, no focus-relevant element keyed with a value that changes on
every render) that only a source-code review can confirm, not an API call; TC-200 checks
only what reaching the API over HTTP can show.

Following test_password_reset.py's convention, the reset token used in each call is a
stand-in literal containing the word "VALID" that the test database recognises as valid
for whichever account most recently requested a reset in this test's own transaction; the
test cases' literal token strings (`reset-tok-5521`, `reset-tok-7741`) are not meaningful
to the seeded test backend, which does not read the real emailed token.
"""

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.auth import USER_ROLE, ensure_user


def _account(db_session: Session, email: str, pw: str) -> None:
    ensure_user(db_session, email=email, password=pw, role=USER_ROLE)


def test_tc197_api_accepts_the_complete_password_value_typed_continuously(
    client: TestClient, db_session: Session
) -> None:
    pw_old = "OldPass!123"
    pw_new = "NewPass!2026Secure"
    _account(db_session, "mia@example.com", pw_old)

    forgot_response = client.post("/auth/password/forgot", json={"email": "mia@example.com"})
    assert forgot_response.status_code == 200, forgot_response.text
    assert forgot_response.json().get("resetEmailSent") is True

    reset_response = client.post(
        "/auth/password/reset",
        json={"token": "RESET-TOKEN-VALID-5521", "newPassword": pw_new},
    )
    assert reset_response.status_code == 200, reset_response.text
    assert reset_response.json().get("passwordReset") is True

    login_response = client.post(
        "/auth/login", json={"email": "mia@example.com", "password": pw_new}
    )
    assert login_response.status_code == 200, login_response.text
    assert login_response.json()["token"]


def test_tc200_api_stores_and_authenticates_a_password_with_repeated_and_special_characters_without_truncation(
    client: TestClient, db_session: Session
) -> None:
    pw_old = "OldPass!123"
    pw_new = "Aa1!Aa1!Aa1!Aa1!Aa1!Aa1!Aa1!Aa1!"
    assert len(pw_new) == 32
    _account(db_session, "mia@example.com", pw_old)

    forgot_response = client.post("/auth/password/forgot", json={"email": "mia@example.com"})
    assert forgot_response.status_code == 200, forgot_response.text
    assert forgot_response.json().get("resetEmailSent") is True

    reset_response = client.post(
        "/auth/password/reset",
        json={"token": "RESET-TOKEN-VALID-7741", "newPassword": pw_new},
    )
    assert reset_response.status_code == 200, reset_response.text
    assert reset_response.json().get("passwordReset") is True

    login_response = client.post(
        "/auth/login", json={"email": "mia@example.com", "password": pw_new}
    )
    assert login_response.status_code == 200, login_response.text
    assert login_response.json()["token"]
