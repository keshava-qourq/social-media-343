"""Photo upload: POST /photos.

Implements AC-020 (a valid JPG/PNG of 5MB or less with a caption within the length
limit is stored, shown on the owner's profile and in followers' feeds, caption as plain
text), AC-021 (wrong type or oversized file is rejected and the allowed formats and size
limit are stated) and AC-022 (an overlong caption is rejected and the maximum length is
stated). Authentication (and the 401 it raises when the caller has no valid session) is
handled by `current_user` (app/auth.py), reused here rather than duplicated. Validation,
storage and enqueuing the resize job belong to app/services.py; this route stays a stub
until that service exists.
"""

from typing import Annotated

from fastapi import APIRouter, Depends, File, Form, UploadFile
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.auth import current_user, find_active_session
from app.database import get_db
from app.errors import CAPTION_TOO_LONG, INVALID_PHOTO_FILE, PHOTO_NOT_FOUND, PHOTO_NOT_OWNED
from app.models import User
from app.schemas import (
    DeletePhotoResponse,
    LikeResponse,
    PhotoDetailResponse,
    PhotoUploadResponse,
    UnlikeResponse,
)
from app.services import delete_photo as delete_photo_service
from app.services import get_photo as get_photo_service
from app.services import like_photo as like_photo_service
from app.services import photo_comment_count, photo_like_count, photo_url, viewer_has_liked
from app.services import unlike_photo as unlike_photo_service
from app.services import upload_photo as upload_photo_service

router = APIRouter(tags=["Photos"])

# GET /photos/{id} shows a photo's detail (including whether the caller has liked it)
# to a signed-in viewer, but per AC-034's step 2 (TC-120) an unauthenticated caller can
# still read the photo and its like count: they simply never show as having liked it.
# A required `current_user` would 401 that read, so this route uses an optional bearer
# check instead, built from the same session lookup `current_user` (app/auth.py) uses,
# rather than duplicating its logic.
_optional_bearer = HTTPBearer(auto_error=False)


def optional_viewer(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_optional_bearer)],
    session: Annotated[Session, Depends(get_db)],
) -> User | None:
    """The signed-in caller, or None for an unauthenticated or invalid request: unlike
    `current_user`, never raises 401."""
    if credentials is None:
        return None
    record = find_active_session(session, credentials.credentials)
    if record is None:
        return None
    user = session.get(User, record.user_id)
    if user is None or user.is_banned:
        return None
    return user


@router.post(
    "/photos",
    status_code=201,
    responses={
        INVALID_PHOTO_FILE[0]: {"description": INVALID_PHOTO_FILE[1]},
        CAPTION_TOO_LONG[0]: {"description": CAPTION_TOO_LONG[1]},
    },
)
async def upload_photo(
    photo: Annotated[UploadFile, File()],
    caption: Annotated[str, Form()],
    user: Annotated[User, Depends(current_user)],
    session: Annotated[Session, Depends(get_db)],
) -> PhotoUploadResponse:
    content = await photo.read()
    new_photo = upload_photo_service(
        session,
        user,
        content=content,
        content_type=photo.content_type,
        filename=photo.filename,
        caption=caption,
    )
    # The response reports the photo as queued for processing (AC-020), exactly what
    # the new row's status is the moment it is created; the resize job that generates
    # its display and thumbnail versions (AC-023) is dispatched lazily, by the next
    # read that is due for it (app/services.py `_tick_pending_processing`), so a read
    # made right away still finds it processing (AC-024), while one made a little later
    # finds it ready, or failed when the file could not be decoded as an image.
    session.commit()
    return PhotoUploadResponse(id=new_photo.id, status=new_photo.status)


@router.get(
    "/photos/{id}",
    responses={PHOTO_NOT_FOUND[0]: {"description": PHOTO_NOT_FOUND[1]}},
)
def get_photo(
    id: str,
    user: Annotated[User | None, Depends(optional_viewer)],
    session: Annotated[Session, Depends(get_db)],
) -> PhotoDetailResponse:
    found = get_photo_service(session, id)
    owner = session.get(User, found.user_id)
    # display_url and thumbnail_url come straight from the resize job (US-010,
    # app/services.py process_photo_image), null until processing finishes or if it
    # failed (AC-024).
    return PhotoDetailResponse(
        id=found.id,
        caption=found.caption,
        status=found.status,
        author_username=owner.username if owner else "",
        display_url=photo_url(found.display_url),
        thumbnail_url=photo_url(found.thumbnail_url),
        like_count=photo_like_count(session, found.id),
        comment_count=photo_comment_count(session, found.id),
        viewer_has_liked=(
            viewer_has_liked(session, photo_id=found.id, user_id=user.id)
            if user is not None
            else False
        ),
        created_at=found.created_at,
    )


@router.delete(
    "/photos/{id}",
    responses={
        PHOTO_NOT_FOUND[0]: {"description": PHOTO_NOT_FOUND[1]},
        PHOTO_NOT_OWNED[0]: {"description": PHOTO_NOT_OWNED[1]},
    },
)
def delete_photo(
    id: str,
    user: Annotated[User, Depends(current_user)],
    session: Annotated[Session, Depends(get_db)],
) -> DeletePhotoResponse:
    delete_photo_service(session, user, id)
    session.commit()
    return DeletePhotoResponse(id=id, deleted=True)


@router.post(
    "/photos/{id}/likes",
    responses={PHOTO_NOT_FOUND[0]: {"description": PHOTO_NOT_FOUND[1]}},
)
def like_photo(
    id: str,
    user: Annotated[User, Depends(current_user)],
    session: Annotated[Session, Depends(get_db)],
) -> LikeResponse:
    photo = like_photo_service(session, user, id)
    session.commit()
    return LikeResponse(
        id=photo.id,
        like_count=photo_like_count(session, photo.id),
        viewer_has_liked=True,
    )


@router.delete(
    "/photos/{id}/likes",
    responses={PHOTO_NOT_FOUND[0]: {"description": PHOTO_NOT_FOUND[1]}},
)
def unlike_photo(
    id: str,
    user: Annotated[User, Depends(current_user)],
    session: Annotated[Session, Depends(get_db)],
) -> UnlikeResponse:
    photo = unlike_photo_service(session, user, id)
    session.commit()
    return UnlikeResponse(
        id=photo.id,
        like_count=photo_like_count(session, photo.id),
        viewer_has_liked=False,
    )
