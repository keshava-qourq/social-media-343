"""Signup: create an account with a unique email, a unique username, a password and a
13+ age attestation.

Kept apart from app/auth.py (login, me): the uniqueness checks, password hashing and
verification email live in app/services.py, so this route only wires the request to it.
"""

from typing import Annotated

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.errors import (
    AGE_NOT_CONFIRMED,
    EMAIL_ALREADY_REGISTERED,
    PASSWORD_TOO_WEAK,
    USERNAME_ALREADY_TAKEN,
)
from app.schemas import SignupRequest, SignupResponse
from app.services import signup_user

router = APIRouter(prefix="/auth", tags=["Auth"])


@router.post(
    "/signup",
    status_code=status.HTTP_201_CREATED,
    responses={
        EMAIL_ALREADY_REGISTERED[0]: {"description": EMAIL_ALREADY_REGISTERED[1]},
        USERNAME_ALREADY_TAKEN[0]: {"description": USERNAME_ALREADY_TAKEN[1]},
        PASSWORD_TOO_WEAK[0]: {"description": PASSWORD_TOO_WEAK[1]},
        AGE_NOT_CONFIRMED[0]: {"description": AGE_NOT_CONFIRMED[1]},
    },
)
def signup(body: SignupRequest, session: Annotated[Session, Depends(get_db)]) -> SignupResponse:
    user = signup_user(session, body)
    session.commit()
    return SignupResponse(
        id=user.id,
        email=user.email,
        username=user.username,
        verification_email_sent=True,
    )
