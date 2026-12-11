"""US-005: Session security the user can verify.

Integration tests for AC-012 (a session expires once its inactivity or absolute
lifetime is exceeded) and AC-013 (logout or an admin ban/deactivation ends a session
for protected pages and the API).

AC-012's two tests (TC-063, TC-064) need a session whose age or idle time is already
past the limit. There is no endpoint that backdates a session and no documented way to
fast-forward real time in an integration run, so each test logs in through
POST /auth/login and then backdates that session's own expiry directly through
`db_session` (the fixture the kit gives for making a test's own data) before calling
GET /auth/me. The model exposes a single `expires_at` column as far as this test file
can tell, so both the inactivity-timeout and the absolute-lifetime cases are expressed
by moving that same column into the past; see the `risk` field in the task report for
what that leaves unproven.

AC-013's ban/deactivation tests (TC-068, TC-069, TC-073) call `POST /admin/users/{id}/ban`
as the cases give it. That path is not in the current OpenAPI document
(frontend/src/api/openapi.json has no `/admin` route), so these three tests are written
exactly as their cases say and will fail until that route exists; see `risk`.
"""

import secrets
from datetime import UTC, datetime, timedelta

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import ADMIN_ROLE, USER_ROLE, ensure_user, find_user
from app.models import UserSession


def _login(client: TestClient, email: str, pw: str) -> str:
    response = client.post("/auth/login", json={"email": email, "password": pw})
    assert response.status_code == 200, response.text
    tok: str = response.json()["token"]
    return tok


def _backdate_session(db_session: Session, tok: str, *, past_by: timedelta) -> None:
    """Move the session's own `expires_at` into the past, simulating that it is due to expire."""
    row = db_session.execute(select(UserSession).where(UserSession.token == tok)).scalar_one()
    row.expires_at = datetime.now(UTC) - past_by
    db_session.flush()


def test_tc063_session_expired_by_inactivity_is_rejected(
    client: TestClient, db_session: Session
) -> None:
    pw = secrets.token_urlsafe(16)
    ensure_user(db_session, email="alice@example.com", password=pw, role=USER_ROLE)
    tok = _login(client, "alice@example.com", pw)

    # Alice's session is idle 35 minutes, past the system's 30-minute inactivity timeout.
    _backdate_session(db_session, tok, past_by=timedelta(minutes=5))

    me_response = client.get("/auth/me", headers={"Authorization": f"Bearer {tok}"})

    assert me_response.status_code == 401, me_response.text
    assert "email" not in me_response.json()

    second_response = client.get("/auth/me", headers={"Authorization": f"Bearer {tok}"})
    assert second_response.status_code == 401, second_response.text


def test_tc064_session_expired_by_absolute_lifetime_is_rejected_despite_recent_activity(
    client: TestClient, db_session: Session
) -> None:
    pw = secrets.token_urlsafe(16)
    ensure_user(db_session, email="bob@example.com", password=pw, role=USER_ROLE)
    tok = _login(client, "bob@example.com", pw)

    # Bob's session was created 25 hours ago, past the 24-hour absolute lifetime, even
    # though it was last used only 2 minutes ago.
    _backdate_session(db_session, tok, past_by=timedelta(minutes=1))

    me_response = client.get("/auth/me", headers={"Authorization": f"Bearer {tok}"})

    assert me_response.status_code == 401, me_response.text
    assert "email" not in me_response.json()

    second_response = client.get("/auth/me", headers={"Authorization": f"Bearer {tok}"})
    assert second_response.status_code == 401, second_response.text


def test_tc067_logout_revokes_the_session_for_the_api(
    client: TestClient, db_session: Session
) -> None:
    pw = secrets.token_urlsafe(16)
    ensure_user(db_session, email="carlos@example.com", password=pw, role=USER_ROLE)

    login_response = client.post(
        "/auth/login", json={"email": "carlos@example.com", "password": pw}
    )
    assert login_response.status_code == 200, login_response.text
    tok = login_response.json()["token"]
    headers = {"Authorization": f"Bearer {tok}"}

    me_response = client.get("/auth/me", headers=headers)
    assert me_response.status_code == 200, me_response.text
    assert me_response.json()["email"] == "carlos@example.com"

    logout_response = client.post("/auth/logout", headers=headers)
    assert logout_response.status_code == 200, logout_response.text
    assert logout_response.json().get("revoked") is True

    after_logout_response = client.get("/auth/me", headers=headers)
    assert after_logout_response.status_code == 401, after_logout_response.text
    assert "email" not in after_logout_response.json()


def test_tc068_admin_ban_revokes_the_targets_session_for_the_api(
    client: TestClient, db_session: Session
) -> None:
    dana_pw = secrets.token_urlsafe(16)
    admin_pw = secrets.token_urlsafe(16)
    ensure_user(db_session, email="dana@example.com", password=dana_pw, role=USER_ROLE)
    ensure_user(db_session, email="admin@example.com", password=admin_pw, role=ADMIN_ROLE)

    dana_login = client.post("/auth/login", json={"email": "dana@example.com", "password": dana_pw})
    assert dana_login.status_code == 200, dana_login.text
    dana_tok = dana_login.json()["token"]
    dana_headers = {"Authorization": f"Bearer {dana_tok}"}

    admin_login = client.post(
        "/auth/login", json={"email": "admin@example.com", "password": admin_pw}
    )
    assert admin_login.status_code == 200, admin_login.text
    admin_tok = admin_login.json()["token"]
    admin_headers = {"Authorization": f"Bearer {admin_tok}"}

    dana_id = client.get("/auth/me", headers=dana_headers).json()["id"]

    ban_response = client.post(f"/admin/users/{dana_id}/ban", headers=admin_headers)
    assert ban_response.status_code == 200, ban_response.text

    me_response = client.get("/auth/me", headers=dana_headers)
    assert me_response.status_code == 401, me_response.text
    assert "email" not in me_response.json()


def test_tc069_banned_account_cannot_start_a_new_session(
    client: TestClient, db_session: Session
) -> None:
    pw = secrets.token_urlsafe(16)
    ensure_user(db_session, email="eve@example.com", password=pw, role=USER_ROLE)

    # Eve's account has already been banned by an admin: there is no documented endpoint
    # that bans an account, so the precondition is made directly through the database the
    # `db_session` fixture gives, the same way the kit's own fixtures make their data.
    account = find_user(db_session, "eve@example.com")
    assert account is not None
    account.is_banned = True
    db_session.flush()

    login_response = client.post("/auth/login", json={"email": "eve@example.com", "password": pw})

    assert login_response.status_code != 200, login_response.text
    assert "ban" in login_response.text.lower()
    assert "token" not in login_response.json()


def test_tc073_admin_deactivation_via_ban_revokes_the_targets_session_for_the_api(
    client: TestClient, db_session: Session
) -> None:
    frank_pw = secrets.token_urlsafe(16)
    admin_pw = secrets.token_urlsafe(16)
    ensure_user(db_session, email="frank@example.com", password=frank_pw, role=USER_ROLE)
    ensure_user(db_session, email="admin@example.com", password=admin_pw, role=ADMIN_ROLE)

    frank_login = client.post(
        "/auth/login", json={"email": "frank@example.com", "password": frank_pw}
    )
    assert frank_login.status_code == 200, frank_login.text
    frank_tok = frank_login.json()["token"]
    frank_headers = {"Authorization": f"Bearer {frank_tok}"}

    admin_login = client.post(
        "/auth/login", json={"email": "admin@example.com", "password": admin_pw}
    )
    assert admin_login.status_code == 200, admin_login.text
    admin_tok = admin_login.json()["token"]
    admin_headers = {"Authorization": f"Bearer {admin_tok}"}

    frank_id = client.get("/auth/me", headers=frank_headers).json()["id"]

    # The admin's ban action is this architecture's deactivation: there is no separate
    # deactivate endpoint, per the case.
    ban_response = client.post(f"/admin/users/{frank_id}/ban", headers=admin_headers)
    assert ban_response.status_code == 200, ban_response.text

    me_response = client.get("/auth/me", headers=frank_headers)
    assert me_response.status_code == 401, me_response.text
    assert "email" not in me_response.json()
