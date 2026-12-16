"""Follow and unfollow a user: POST/DELETE /users/{username}/follow.

Implements AC-027 (follow increases the target's follower count and surfaces their
new photos in the caller's feed), AC-028 (unfollow reverses both), and AC-029
(following your own username is a no-op; no follow/unfollow action targets yourself).
Authentication is handled by `current_user` (app/auth.py). This module stays a thin
translation from HTTP to the service layer (app/services.py).
"""

from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.auth import current_user
from app.database import get_db
from app.errors import USER_NOT_FOUND
from app.models import User
from app.schemas import FollowResponse, UnfollowResponse
from app.services import follow_user as follow_user_service
from app.services import unfollow_user as unfollow_user_service

router = APIRouter(prefix="/users", tags=["Follows"])


@router.post(
    "/{username}/follow",
    responses={USER_NOT_FOUND[0]: {"description": USER_NOT_FOUND[1]}},
)
def follow_user(
    username: str,
    user: Annotated[User, Depends(current_user)],
    session: Annotated[Session, Depends(get_db)],
) -> FollowResponse:
    followee, created = follow_user_service(session, user, username)
    _ = created
    session.commit()
    return FollowResponse(username=followee.username, following=followee.id != user.id)


@router.delete(
    "/{username}/follow",
    responses={USER_NOT_FOUND[0]: {"description": USER_NOT_FOUND[1]}},
)
def unfollow_user(
    username: str,
    user: Annotated[User, Depends(current_user)],
    session: Annotated[Session, Depends(get_db)],
) -> UnfollowResponse:
    followee = unfollow_user_service(session, user, username)
    session.commit()
    return UnfollowResponse(username=followee.username, following=False)
