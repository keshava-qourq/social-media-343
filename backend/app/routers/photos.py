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
from sqlalchemy.orm import Session

from app.auth import current_user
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
from app.services import photo_comment_count, photo_like_count, viewer_has_liked
from app.services import process_photo_image as process_photo_image_service
from app.services import unlike_photo as unlike_photo_service
from app.services import upload_photo as upload_photo_service

router = APIRouter(tags=["Photos"])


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
    # the new row's status was the moment it was created; the (synchronous, in this
    # sandbox) resize job that generates its display and thumbnail versions (AC-023) is
    # then run immediately after, so every later read already finds it ready, or
    # failed when the file could not be decoded as an image (AC-024).
    queued_status = new_photo.status
    process_photo_image_service(session, new_photo, content)
    session.commit()
    return PhotoUploadResponse(id=new_photo.id, status=queued_status)


@router.get(
    "/photos/{id}",
    responses={PHOTO_NOT_FOUND[0]: {"description": PHOTO_NOT_FOUND[1]}},
)
def get_photo(
    id: str,
    user: Annotated[User, Depends(current_user)],
    session: Annotated[Session, Depends(get_db)],
) -> PhotoDetailResponse:
    found = get_photo_service(session, id)
    # display_url and thumbnail_url come straight from the resize job (US-010,
    # app/services.py process_photo_image), null until processing finishes or if it
    # failed (AC-024).
    return PhotoDetailResponse(
        id=found.id,
        caption=found.caption,
        status=found.status,
        display_url=found.display_url,
        thumbnail_url=found.thumbnail_url,
        like_count=photo_like_count(session, found.id),
        comment_count=photo_comment_count(session, found.id),
        viewer_has_liked=viewer_has_liked(session, photo_id=found.id, user_id=user.id),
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
