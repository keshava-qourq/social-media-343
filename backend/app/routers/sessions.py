"""Logout: revoke the opaque session token issued by POST /auth/login.

Login (app/auth.py) already issues the token this story's AC-006 needs; this router adds
the other half of the pair, AC-008's logout, plus the error the sessions entity needs
when the token handed in is already gone (already revoked, never issued, or expired).

Kept apart from app/auth.py: that module owns the token issued at login and the
`current_user` dependency every protected route uses; this one owns only ending a
session, wired here to `revoke_session` (app/auth.py), which does the work against the
sessions table.
"""

from typing import Annotated

from fastapi import APIRouter, Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.auth import revoke_session
from app.database import get_db
from app.errors import NO_ACTIVE_SESSION
from app.schemas import LogoutResponse

router = APIRouter(prefix="/auth", tags=["Auth"])

_bearer = HTTPBearer(auto_error=False)


@router.post(
    "/logout",
    responses={NO_ACTIVE_SESSION[0]: {"description": NO_ACTIVE_SESSION[1]}},
)
def logout(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)],
    session: Annotated[Session, Depends(get_db)],
) -> LogoutResponse:
    revoke_session(session, credentials.credentials if credentials else None)
    session.commit()
    return LogoutResponse(revoked=True)
