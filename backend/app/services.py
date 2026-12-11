"""The backing services this application is configured to reach, and the sprint's
business logic that is more than a route can hold.

SERVICES/configured_services(): see the module docstring history -- each entry maps a
service to the environment variable that addresses it, so the health check reports what
the running deployment can actually reach.

signup_user(): the logic behind POST /auth/signup (app/routers/signup.py) -- validates
the request against the stated password-strength and minimum-age rules, checks the email
and username are unique, hashes the password, creates the account and its verification
email token, and sends the verification email.
"""

import os
import re
import secrets
from uuid import uuid4

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.auth import find_user, find_user_by_username, hash_password
from app.errors import (
    AGE_NOT_CONFIRMED,
    EMAIL_ALREADY_REGISTERED,
    PASSWORD_TOO_WEAK,
    USERNAME_ALREADY_TAKEN,
)
from app.models import EmailToken, User
from app.schemas import SignupRequest

SERVICES = {
    "redis-queue": "REDIS_URL",
}

USER_ROLE = "user"

# At least 8 characters, with at least one lowercase letter, one uppercase letter, one
# digit and one character that is none of those (the "special character" the signup
# page asks for).
_HAS_LOWER = re.compile(r"[a-z]")
_HAS_UPPER = re.compile(r"[A-Z]")
_HAS_DIGIT = re.compile(r"\d")
_HAS_SPECIAL = re.compile(r"[^A-Za-z0-9]")


def configured_services() -> dict[str, bool]:
    """Each service mapped to whether its connection variable is set."""
    return {name: bool(os.getenv(var)) for name, var in SERVICES.items()}


def password_meets_strength_rules(password: str) -> bool:
    return (
        len(password) >= 8
        and bool(_HAS_LOWER.search(password))
        and bool(_HAS_UPPER.search(password))
        and bool(_HAS_DIGIT.search(password))
        and bool(_HAS_SPECIAL.search(password))
    )


def send_verification_email(email: str, token: str) -> None:
    """Send the verification email.

    No email provider is configured for this sandbox, so this logs the send instead of
    calling one; a deployment that sets SENDGRID_API_KEY (.env.example) would use it
    here. Kept as its own function so a unit test can replace it and assert on the call
    without sending anything.
    """
    print(f"[email] verification email sent to {email} (token={token})")  # noqa: T201


def signup_user(session: Session, body: SignupRequest) -> User:
    """Create the account `body` describes, or raise the error code it violates.

    Order of checks: the age attestation and the password are checked against the fixed
    rules first (no database access needed), then the email and the username are checked
    for uniqueness.
    """
    if not body.age_confirmed:
        raise HTTPException(*AGE_NOT_CONFIRMED)
    if not password_meets_strength_rules(body.password):
        raise HTTPException(*PASSWORD_TOO_WEAK)

    email = body.email.strip().lower()
    username = body.username.strip()

    if find_user(session, email) is not None:
        raise HTTPException(*EMAIL_ALREADY_REGISTERED)
    if find_user_by_username(session, username) is not None:
        raise HTTPException(*USERNAME_ALREADY_TAKEN)

    user = User(
        id=str(uuid4()),
        email=email,
        username=username,
        password_hash=hash_password(body.password),
        role=USER_ROLE,
        age_confirmed=True,
    )
    session.add(user)
    session.flush()

    token = secrets.token_urlsafe(32)
    session.add(
        EmailToken(id=str(uuid4()), user_id=user.id, token=token, purpose="email_verification")
    )
    session.flush()

    send_verification_email(user.email, token)
    return user
