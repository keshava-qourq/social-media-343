"""Public profiles: GET /users/{username} and GET /users/{username}/photos.

Implements AC-016 (profile fields, follower/following counts, photo grid newest first)
and AC-017 (empty-state when the user has no photos). A banned or deleted user's
username reads exactly like one that never existed (USER_NOT_FOUND), so neither
response reveals that the account exists.
"""

from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.errors import USER_NOT_FOUND
from app.schemas import PhotoGridResponse, PhotoThumbnail, PublicProfileResponse
from app.services import (
    DEFAULT_PHOTO_PAGE_SIZE,
    follower_count,
    following_count,
    get_public_profile,
    get_user_photo_page,
)

router = APIRouter(prefix="/users", tags=["Profile"])


@router.get(
    "/{username}",
    responses={USER_NOT_FOUND[0]: {"description": USER_NOT_FOUND[1]}},
)
def get_public_profile_route(
    username: str,
    session: Annotated[Session, Depends(get_db)],
) -> PublicProfileResponse:
    user = get_public_profile(session, username)
    return PublicProfileResponse(
        username=user.username,
        avatar_url=user.avatar_url,
        bio=user.bio,
        follower_count=follower_count(session, user.id),
        following_count=following_count(session, user.id),
    )


@router.get(
    "/{username}/photos",
    responses={USER_NOT_FOUND[0]: {"description": USER_NOT_FOUND[1]}},
)
def get_user_photos(
    username: str,
    session: Annotated[Session, Depends(get_db)],
    cursor: Annotated[str | None, Query()] = None,
    limit: Annotated[int, Query(ge=1, le=100)] = DEFAULT_PHOTO_PAGE_SIZE,
) -> PhotoGridResponse:
    photos, next_cursor = get_user_photo_page(session, username, cursor=cursor, limit=limit)
    return PhotoGridResponse(
        photos=[
            PhotoThumbnail(
                id=photo.id, thumbnail_url=photo.thumbnail_url, created_at=photo.created_at
            )
            for photo in photos
        ],
        next_cursor=next_cursor,
    )
