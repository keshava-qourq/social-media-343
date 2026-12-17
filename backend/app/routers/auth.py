"""Email verification: consume a one-time link, or ask for a fresh one.

Kept apart from app/auth.py (login, me) and app/routers/signup.py (account creation):
the token lookup, expiry and single-use checks live in app/services.py, so these routes
only wire the request to it.
"""

from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.errors import INVALID_VERIFICATION_TOKEN, VERIFICATION_LINK_EXPIRED
from app.schemas import (
    ResendVerificationRequest,
    ResendVerificationResponse,
    VerifyEmailResponse,
)
from app.services import resend_verification_email, verify_email_token

router = APIRouter(prefix="/auth", tags=["Auth"])


@router.get(
    "/verify",
    responses={
        INVALID_VERIFICATION_TOKEN[0]: {"description": INVALID_VERIFICATION_TOKEN[1]},
        VERIFICATION_LINK_EXPIRED[0]: {"description": VERIFICATION_LINK_EXPIRED[1]},
    },
)
def verify_email(
    session: Annotated[Session, Depends(get_db)],
    token: Annotated[str | None, Query()] = None,
) -> VerifyEmailResponse:
    user = verify_email_token(session, token)
    session.commit()
    return VerifyEmailResponse(email=user.email, verified=True)


@router.post(
    "/verify/resend",
    responses={
        INVALID_VERIFICATION_TOKEN[0]: {"description": INVALID_VERIFICATION_TOKEN[1]},
    },
)
def resend_verification(
    body: ResendVerificationRequest, session: Annotated[Session, Depends(get_db)]
) -> ResendVerificationResponse:
    resend_verification_email(session, body.email)
    session.commit()
    return ResendVerificationResponse(verification_email_sent=True)
