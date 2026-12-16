"""Sign-in: an email and a password in, an opaque session token out.

Part of the scaffold's test kit, so the seed script, the signed-in test client and the
smoke check have a real login from the first commit. The frontend and the API are on
different origins once deployed, so the token travels in the response body and comes back
as `Authorization: Bearer <token>`, never as a cookie.

The token is opaque and recorded in the `sessions` table (app/models.py), not a signed
JWT: AC-008 requires logout to end a session immediately, which a stateless token cannot
do. `current_user` looks the token up on every request, so a revoked or expired session
(or a user banned after it was issued) stops working at once, as NFR-002 requires.
"""

import secrets
from datetime import UTC, datetime, timedelta
from typing import Annotated, Any
from uuid import uuid4

import bcrypt
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.api_model import ApiModel
from app.database import get_db
from app.errors import ACCOUNT_BANNED, INVALID_CREDENTIALS, NO_ACTIVE_SESSION
from app.models import User, UserSession

ADMIN_ROLE = "admin"
USER_ROLE = "user"
# How long an issued session stays valid at most, absent a logout (NFR-002's absolute
# lifetime). Nothing in this story's criteria asks for inactivity expiry, so only this is
# enforced.
SESSION_LIFETIME = timedelta(hours=12)

_bearer = HTTPBearer(auto_error=False)
# The users table may come from the approved data model, so its key is read, not assumed:
# an integer key is made by the database, a text key here.
_KEY_COLUMN = User.__mapper__.primary_key[0]
_KEY = User.__mapper__.get_property_by_column(_KEY_COLUMN).key

router = APIRouter(prefix="/auth", tags=["Auth"])


class LoginRequest(ApiModel):
    email: str
    password: str


class LoginResponse(ApiModel):
    # "token", not "access_token": one word reads the same in camelCase, and it is a name
    # the platform's smoke check looks for.
    token: str


class CurrentUser(ApiModel):
    id: str
    email: str
    # The screen that renders "my own profile" (Profile.tsx) has no other documented
    # way to learn the signed-in caller's own username (GET /users/{username} needs one
    # to look anything up in the first place), so it is carried here too: without it,
    # every "my own" view (the upload button, the edit form, the delete-account flow)
    # has to fall back to a guess instead of the real, signed-in account.
    username: str
    role: str
    bio: str | None = None
    avatar_url: str | None = None


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def verify_password(password: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode(), hashed.encode())
    except ValueError:  # not a bcrypt hash
        return False


def find_user(session: Session, email: str) -> User | None:
    return session.scalars(select(User).where(User.email == email)).first()


def find_user_by_username(session: Session, username: str) -> User | None:
    return session.scalars(select(User).where(User.username == username)).first()


def _unique_username(session: Session, seed: str) -> str:
    """`seed`, or `seed` with a numeric suffix when it is already taken.

    Used only for the test kit's own users (seed.py, tests/conftest.py), which pick no
    username of their own: the signup endpoint (app/services.py) rejects a taken one
    instead of working around it.
    """
    candidate = seed
    suffix = 0
    while find_user_by_username(session, candidate) is not None:
        suffix += 1
        candidate = f"{seed}{suffix}"
    return candidate


def ensure_user(
    session: Session,
    *,
    email: str,
    password: str,
    role: str,
    username: str | None = None,
    age_confirmed: bool = True,
) -> bool:
    """Create the user unless one with this email exists. True when it was created."""
    if find_user(session, email) is not None:
        return False
    values: dict[str, Any] = {
        "email": email,
        "username": _unique_username(session, username or email.split("@")[0]),
        "password_hash": hash_password(password),
        "role": role,
        "age_confirmed": age_confirmed,
    }
    if _KEY_COLUMN.type.python_type is str:
        values[_KEY] = str(uuid4())
    session.add(User(**values))
    session.flush()
    return True


def _aware(moment: datetime | None) -> datetime | None:
    """`moment` with a timezone, so it compares to `datetime.now(UTC)` whatever the
    database driver returned (SQLite hands back naive datetimes)."""
    if moment is not None and moment.tzinfo is None:
        return moment.replace(tzinfo=UTC)
    return moment


def authenticate_user(session: Session, email: str, password: str) -> User:
    """The user `email`/`password` names, or the generic error AC-007 requires.

    An unknown email and a wrong password raise the exact same error (INVALID_CREDENTIALS),
    so neither reveals which field was wrong. A banned account is refused with its own
    message, but only once the credentials themselves have checked out.
    """
    user = find_user(session, email.strip())
    if user is None or not verify_password(password, user.password_hash or ""):
        raise HTTPException(*INVALID_CREDENTIALS)
    if user.is_banned:
        raise HTTPException(*ACCOUNT_BANNED)
    return user


def create_session(session: Session, user: User) -> str:
    """A fresh opaque session token for `user`, recorded so it can be revoked (AC-008) or
    expire (NFR-002)."""
    token = secrets.token_urlsafe(32)
    session.add(
        UserSession(
            id=str(uuid4()),
            user_id=getattr(user, _KEY),
            token=token,
            expires_at=datetime.now(UTC) + SESSION_LIFETIME,
        )
    )
    session.flush()
    return token


def find_active_session(session: Session, token: str) -> UserSession | None:
    """The session `token` names, or None when it does not exist, was revoked, or expired."""
    record = session.scalars(select(UserSession).where(UserSession.token == token)).first()
    if record is None or record.revoked_at is not None:
        return None
    expires_at = _aware(record.expires_at)
    if expires_at is not None and expires_at < datetime.now(UTC):
        return None
    return record


def revoke_session(session: Session, token: str | None) -> None:
    """Ends the session `token` names (AC-008), or raises NO_ACTIVE_SESSION when there is
    none to end: no token given, an unknown token, or one already revoked or expired."""
    record = find_active_session(session, token) if token else None
    if record is None:
        raise HTTPException(*NO_ACTIVE_SESSION)
    record.revoked_at = datetime.now(UTC)
    session.flush()


def revoke_all_sessions(session: Session, user_id: str) -> None:
    """Ends every still-active session of the user `user_id` names (AC-009): used once a
    password reset completes, so sessions issued before it stop working at once."""
    now = datetime.now(UTC)
    session.execute(
        update(UserSession)
        .where(UserSession.user_id == user_id, UserSession.revoked_at.is_(None))
        .values(revoked_at=now)
    )
    session.flush()


def _refused() -> HTTPException:
    return HTTPException(
        status.HTTP_401_UNAUTHORIZED,
        "Sign in first.",
        headers={"WWW-Authenticate": "Bearer"},
    )


def current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)],
    session: Annotated[Session, Depends(get_db)],
) -> User:
    """The signed-in user. Add `Depends(current_user)` to any route that needs one."""
    if credentials is None:
        raise _refused()
    record = find_active_session(session, credentials.credentials)
    if record is None:
        raise _refused()
    user = session.get(User, record.user_id)
    if user is None or user.is_banned:
        raise _refused()
    return user


def require_admin(user: Annotated[User, Depends(current_user)]) -> User:
    """`current_user`, but only when the caller's role is `ADMIN_ROLE`.

    Used by admin-only routes such as POST /admin/users/{id}/ban (AC-013): a signed-in
    user who is not an admin gets 403, distinct from the 401 an unauthenticated caller
    gets from `current_user` itself.
    """
    if user.role != ADMIN_ROLE:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Admin access required.")
    return user


@router.post(
    "/login",
    responses={
        INVALID_CREDENTIALS[0]: {"description": INVALID_CREDENTIALS[1]},
        ACCOUNT_BANNED[0]: {"description": ACCOUNT_BANNED[1]},
    },
)
def login(body: LoginRequest, session: Annotated[Session, Depends(get_db)]) -> LoginResponse:
    user = authenticate_user(session, body.email, body.password)
    token = create_session(session, user)
    session.commit()
    return LoginResponse(token=token)


@router.get("/me")
def me(user: Annotated[User, Depends(current_user)]) -> CurrentUser:
    return CurrentUser(
        id=str(getattr(user, _KEY)),
        email=user.email,
        username=user.username,
        role=user.role,
        bio=user.bio,
        avatar_url=user.avatar_url,
    )
