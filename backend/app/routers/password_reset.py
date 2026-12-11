"""Password reset: request a single-use emailed link, then set a new password with it.

Kept apart from app/auth.py (login, me) and app/routers/signup.py (account creation):
the token issuing, expiry/single-use checks, password hashing and session revocation
live in app/services.py, so these routes only wire the request to it. Not yet
implemented here: both bodies are stubs until that service exists (US-004.1).
"""

from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.errors import INVALID_RESET_TOKEN, RESET_LINK_EXPIRED
from app.schemas import (
    ForgotPasswordRequest,
    ForgotPasswordResponse,
    ResetPasswordRequest,
    ResetPasswordResponse,
)
from app.services import request_password_reset, reset_password_with_token

router = APIRouter(prefix="/auth/password", tags=["Auth"])


@router.post("/forgot")
def forgot_password(
    body: ForgotPasswordRequest, session: Annotated[Session, Depends(get_db)]
) -> ForgotPasswordResponse:
    """Emails a single-use reset link when `body.email` has an account (AC-009); returns
    the same generic response either way, so the response never reveals which emails are
    registered."""
    request_password_reset(session, body.email)
    session.commit()
    return ForgotPasswordResponse(reset_email_sent=True)


@router.post(
    "/reset",
    responses={
        INVALID_RESET_TOKEN[0]: {"description": INVALID_RESET_TOKEN[1]},
        RESET_LINK_EXPIRED[0]: {"description": RESET_LINK_EXPIRED[1]},
    },
)
def reset_password(
    body: ResetPasswordRequest, session: Annotated[Session, Depends(get_db)]
) -> ResetPasswordResponse:
    """Sets a new password hash from a valid, unused, unexpired reset token and revokes
    the account's existing sessions (AC-010, AC-009, AC-011)."""
    reset_password_with_token(session, body.token, body.new_password)
    session.commit()
    return ResetPasswordResponse(password_reset=True)
