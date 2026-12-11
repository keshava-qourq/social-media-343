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
from app.schemas import DeletePhotoResponse, PhotoUploadResponse
from app.services import delete_photo as delete_photo_service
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
    session.commit()
    return PhotoUploadResponse(id=new_photo.id, status=new_photo.status)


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
