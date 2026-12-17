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
from app.schemas import (
    PhotoGridResponse,
    PhotoThumbnail,
    PublicProfileResponse,
    SearchUsersResponse,
)
from app.services import (
    DEFAULT_PHOTO_PAGE_SIZE,
    follower_count,
    follower_counts,
    following_count,
    following_counts,
    get_public_profile,
    get_user_photo_page,
)
from app.services import search_users as search_users_service

router = APIRouter(prefix="/users", tags=["Profile"])

# Unprefixed: the endpoint lives at /search/users, not under /users/{username}.
search_router = APIRouter(tags=["Search"])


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
    session.commit()
    return PhotoGridResponse(
        photos=[
            PhotoThumbnail(
                id=photo.id, thumbnail_url=photo.thumbnail_url, created_at=photo.created_at
            )
            for photo in photos
        ],
        next_cursor=next_cursor,
    )


@search_router.get("/search/users")
def search_users(
    session: Annotated[Session, Depends(get_db)],
    q: Annotated[str, Query(min_length=1)],
) -> SearchUsersResponse:
    """Search public profiles by username or name (AC-040). A term matching no public
    profile returns an empty list, the empty-state of AC-041, not an error."""
    matches = search_users_service(session, q)
    match_ids = [user.id for user in matches]
    followers_by_id = follower_counts(session, match_ids)
    following_by_id = following_counts(session, match_ids)
    return SearchUsersResponse(
        profiles=[
            PublicProfileResponse(
                username=user.username,
                avatar_url=user.avatar_url,
                bio=user.bio,
                follower_count=followers_by_id.get(user.id, 0),
                following_count=following_by_id.get(user.id, 0),
            )
            for user in matches
        ],
        empty_state_message=None if matches else "No users found.",
    )
