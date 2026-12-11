"""US-006: Delete my account and data.

Integration tests for AC-014 (DELETE /me removes or anonymises the account, profile,
photos and personal data, ends sessions, and makes the username/profile no longer
publicly discoverable) and AC-015 (a published privacy policy and minimum-age notice;
here, only the backend's own acceptance behaviour for the attestation they describe is
checked, per the case).

The cases' preconditions describe Ana as already having a photo (P-500, caption
"Morning coffee") and a bio ("Coffee enthusiast"). Neither the API spec
(frontend/src/api/openapi.json) nor this test kit exposes an endpoint or a fixture that
creates a photo or a bio for a user, so these tests build Ana through
POST /auth/signup and POST /auth/login only, and exercise DELETE /me as the case
describes; see `risk` in the task report for what that leaves unproven about the photo
and bio themselves.

TC-078's endpoints, GET /users/{username} and GET /users/{username}/photos, are not in
the current OpenAPI document either. They are written exactly as the case gives them;
see `risk`.
"""

import secrets

from fastapi.testclient import TestClient


def _pw() -> str:
    """A password that meets the stated strength rules: upper, lower, digit, special."""
    return "Aa1!" + secrets.token_urlsafe(12)


def _signup_and_login_ana(client: TestClient) -> str:
    """Signs up Ana (ana_pics / ana@example.com) and logs her in. Returns her session token."""
    pw = _pw()
    signup_response = client.post(
        "/auth/signup",
        json={
            "email": "ana@example.com",
            "username": "ana_pics",
            "password": pw,
            "ageConfirmed": True,
        },
    )
    assert signup_response.status_code == 201, signup_response.text

    login_response = client.post("/auth/login", json={"email": "ana@example.com", "password": pw})
    assert login_response.status_code == 200, login_response.text
    tok: str = login_response.json()["token"]
    return tok


def test_tc076_delete_own_account_via_api(client: TestClient) -> None:
    # Ana has one photo (P-500, "Morning coffee") and a bio ("Coffee enthusiast") per the
    # case; no endpoint or fixture in this kit creates either, so this test proves what
    # DELETE /me itself reports for the account it has (see module docstring).
    tok = _signup_and_login_ana(client)
    headers = {"Authorization": f"Bearer {tok}"}

    delete_response = client.delete("/me", headers=headers)

    assert delete_response.status_code == 200, delete_response.text
    assert delete_response.json().get("deleted") is True


def test_tc077_old_session_token_rejected_after_account_deletion(
    client: TestClient,
) -> None:
    tok = _signup_and_login_ana(client)
    headers = {"Authorization": f"Bearer {tok}"}

    delete_response = client.delete("/me", headers=headers)
    assert delete_response.status_code == 200, delete_response.text

    me_response = client.get("/auth/me", headers=headers)

    assert me_response.status_code == 401, me_response.text


def test_tc078_deleted_users_public_profile_no_longer_accessible(
    client: TestClient,
) -> None:
    tok = _signup_and_login_ana(client)
    headers = {"Authorization": f"Bearer {tok}"}

    delete_response = client.delete("/me", headers=headers)
    assert delete_response.status_code == 200, delete_response.text

    profile_response = client.get("/users/ana_pics")
    assert profile_response.status_code == 404, profile_response.text

    photos_response = client.get("/users/ana_pics/photos")
    assert photos_response.status_code == 404, photos_response.text


def test_tc079_account_deletion_rejected_without_authentication(
    client: TestClient,
) -> None:
    delete_response = client.delete("/me")

    assert delete_response.status_code == 401, delete_response.text


def test_tc082_signup_succeeds_with_the_minimum_age_attestation(
    client: TestClient,
) -> None:
    pw = _pw()
    signup_response = client.post(
        "/auth/signup",
        json={
            "email": "newuser2026@example.com",
            "username": "newuser2026",
            "password": pw,
            "ageConfirmed": True,
        },
    )

    assert signup_response.status_code == 201, signup_response.text

    login_response = client.post(
        "/auth/login",
        json={"email": "newuser2026@example.com", "password": pw},
    )
    assert login_response.status_code == 200, login_response.text
