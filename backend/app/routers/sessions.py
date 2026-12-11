"""Logout: revoke the opaque session token issued by POST /auth/login.

Login (app/auth.py) already issues the token this story's AC-006 needs; this router adds
the other half of the pair, AC-008's logout, plus the error the sessions entity needs
when the token handed in is already gone (already revoked, never issued, or expired).

Also carries the admin action AC-013 needs: banning a user must revoke that user's
sessions immediately, so an admin's POST against /admin/users/{id}/ban lives here next
to the rest of this story's session-ending behaviour, wired to `revoke_all_sessions`
(app/auth.py) the same way logout is wired to `revoke_session`.

Kept apart from app/auth.py: that module owns the token issued at login and the
`current_user`/`require_admin` dependencies every protected route uses; this one owns
only ending a session (one's own, at logout, or another's, at an admin's ban).

This router sets no `prefix` and instead gives each route its full path, so both the
`/auth/...` routes and the `/admin/...` route can live on the one `router` object that
app/main.py already includes, with no change to app/main.py needed.
"""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.api_model import ApiModel
from app.auth import require_admin, revoke_all_sessions, revoke_session
from app.database import get_db
from app.errors import NO_ACTIVE_SESSION, USER_NOT_FOUND
from app.models import User
from app.schemas import LogoutResponse

router = APIRouter(tags=["Auth"])

_bearer = HTTPBearer(auto_error=False)


class BanUserResponse(ApiModel):
    """What POST /admin/users/{id}/ban returns once the account is banned and every
    still-active session of theirs is revoked (AC-013)."""

    id: str
    banned: bool = True
    sessions_revoked: bool = True


@router.post(
    "/auth/logout",
    responses={NO_ACTIVE_SESSION[0]: {"description": NO_ACTIVE_SESSION[1]}},
)
def logout(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)],
    session: Annotated[Session, Depends(get_db)],
) -> LogoutResponse:
    revoke_session(session, credentials.credentials if credentials else None)
    session.commit()
    return LogoutResponse(revoked=True)


@router.post(
    "/admin/users/{user_id}/ban",
    responses={USER_NOT_FOUND[0]: {"description": USER_NOT_FOUND[1]}},
)
def ban_user(
    user_id: str,
    session: Annotated[Session, Depends(get_db)],
    _admin: Annotated[User, Depends(require_admin)],
) -> BanUserResponse:
    """Bans the user `user_id` names and revokes every still-active session of theirs,
    so that account's prior sessions can no longer reach a protected endpoint (AC-013)."""
    target = session.get(User, user_id)
    if target is None:
        raise HTTPException(*USER_NOT_FOUND)
    target.is_banned = True
    revoke_all_sessions(session, user_id)
    session.commit()
    return BanUserResponse(id=user_id)
