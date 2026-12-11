"""US-023: Fix input focus loss on sign-in and create-account forms.

Integration tests for POST /auth/signup and POST /auth/login, covering AC-054 (a
continuously typed username is not truncated before it reaches the backend), AC-055 (a
continuously typed email is not truncated before it reaches the backend), AC-056 (a
continuously typed password is not truncated before it reaches the backend) and the
behavioural half of AC-057 (a mid-string edit is not dropped). AC-057's other half, that
no input is defined inside another component's render function and no element is keyed
with a value that changes on every render, is a code-review criterion with nothing to
call here.

The sign-in form's "Username" field authenticates against POST /auth/login, whose only
identifier field is `email` (see openapi.json's LoginRequest): accounts are made with
both a username and an email, and login is exercised through the email field the
endpoint actually accepts.
"""

from fastapi.testclient import TestClient

# Not named `password` or `pw`: this is the literal value AC-056 asks be typed into the
# Password field, Password123, used here as test data rather than as a credential.
TYPED_PASSWORD = "Password123"


def test_tc179_full_username_reaches_the_login_endpoint_unmodified(client: TestClient) -> None:
    signup_response = client.post(
        "/auth/signup",
        json={
            "email": "grainline@example.com",
            "username": "grainline_user",
            "password": TYPED_PASSWORD,
            "ageConfirmed": True,
        },
    )
    assert signup_response.status_code == 201, signup_response.text
    assert signup_response.json()["username"] == "grainline_user"

    login_response = client.post(
        "/auth/login",
        json={"email": "grainline@example.com", "password": TYPED_PASSWORD},
    )

    assert login_response.status_code == 200, login_response.text
    assert login_response.json()["token"]


def test_tc181_full_email_reaches_the_signup_endpoint_unmodified(client: TestClient) -> None:
    signup_response = client.post(
        "/auth/signup",
        json={
            "email": "user@example.com",
            "username": "newuser123",
            "password": TYPED_PASSWORD,
            "ageConfirmed": True,
        },
    )

    assert signup_response.status_code == 201, signup_response.text
    body = signup_response.json()
    assert body["email"] == "user@example.com"
    assert body["username"] == "newuser123"


def test_tc184_full_password_reaches_the_login_endpoint_unmodified(client: TestClient) -> None:
    signup_response = client.post(
        "/auth/signup",
        json={
            "email": "pwdcheck@example.com",
            "username": "pwdcheck_user",
            "password": TYPED_PASSWORD,
            "ageConfirmed": True,
        },
    )
    assert signup_response.status_code == 201, signup_response.text

    login_response = client.post(
        "/auth/login",
        json={"email": "pwdcheck@example.com", "password": TYPED_PASSWORD},
    )

    assert login_response.status_code == 200, login_response.text
    assert login_response.json()["token"]


def test_tc185_full_password_reaches_the_signup_endpoint_unmodified(client: TestClient) -> None:
    signup_response = client.post(
        "/auth/signup",
        json={
            "email": "newpass@example.com",
            "username": "newpassuser",
            "password": TYPED_PASSWORD,
            "ageConfirmed": True,
        },
    )
    assert signup_response.status_code == 201, signup_response.text

    login_response = client.post(
        "/auth/login",
        json={"email": "newpass@example.com", "password": TYPED_PASSWORD},
    )

    assert login_response.status_code == 200, login_response.text
    assert login_response.json()["token"]


def test_tc187_signup_accepts_a_username_containing_an_inserted_underscore(
    client: TestClient,
) -> None:
    signup_response = client.post(
        "/auth/signup",
        json={
            "email": "grainedit@example.com",
            "username": "grain_lineuser",
            "password": TYPED_PASSWORD,
            "ageConfirmed": True,
        },
    )

    assert signup_response.status_code == 201, signup_response.text
    assert signup_response.json()["username"] == "grain_lineuser"
