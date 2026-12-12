"""Home feed: GET /feed.

Implements AC-030 (followed users' ready photos, newest first, each with its caption,
like count and comment count) and AC-031 (an empty-state message when the caller
follows no one, or no followed user has posted, prompting them to find and follow
users). Cursor paginated for infinite scroll. Authentication (and the 401 it raises
when the caller has no valid session) is handled by `current_user` (app/auth.py).
"""

from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.auth import current_user
from app.database import get_db
from app.models import User
from app.schemas import FeedPhoto, FeedResponse
from app.services import DEFAULT_FEED_PAGE_SIZE, EMPTY_FEED_MESSAGE, get_feed_page, photo_url

router = APIRouter(tags=["Feed"])


@router.get("/feed")
def get_feed(
    user: Annotated[User, Depends(current_user)],
    session: Annotated[Session, Depends(get_db)],
    cursor: Annotated[str | None, Query()] = None,
    limit: Annotated[int, Query(ge=1, le=100)] = DEFAULT_FEED_PAGE_SIZE,
) -> FeedResponse:
    entries, next_cursor = get_feed_page(session, user, cursor=cursor, limit=limit)
    photos = [
        FeedPhoto(
            id=entry.photo.id,
            author_username=entry.author_username,
            thumbnail_url=photo_url(entry.photo.thumbnail_url),
            caption=entry.photo.caption,
            like_count=entry.like_count,
            comment_count=entry.comment_count,
            created_at=entry.photo.created_at,
        )
        for entry in entries
    ]
    empty_state_message = None if photos else EMPTY_FEED_MESSAGE
    return FeedResponse(
        photos=photos, next_cursor=next_cursor, empty_state_message=empty_state_message
    )
