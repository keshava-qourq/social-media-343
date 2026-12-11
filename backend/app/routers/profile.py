"""Profile editing: PATCH /me/profile and PUT /me/avatar.

Implements AC-018 (save a bio within the length limit and upload a JPG/PNG avatar
within the size limit, both then shown on the profile) and AC-019 (a bio over the
length limit is rejected with the maximum stated). Authentication (and the 401 it
raises when the caller has no valid session) is handled by `current_user`
(app/auth.py), reused here rather than duplicated. The actual validation and
persistence live in app/services.py (update_bio, update_avatar), so this module stays
a thin translation from HTTP to the service layer.
"""

from typing import Annotated

from fastapi import APIRouter, Depends, File, UploadFile
from sqlalchemy.orm import Session

from app.auth import current_user
from app.database import get_db
from app.errors import AVATAR_TOO_LARGE, BIO_TOO_LONG, UNSUPPORTED_AVATAR_TYPE
from app.models import User
from app.schemas import AvatarUploadResponse, UpdateProfileRequest, UpdateProfileResponse
from app.services import update_avatar as update_avatar_service
from app.services import update_bio

router = APIRouter(tags=["Profile"])


@router.patch(
    "/me/profile",
    responses={BIO_TOO_LONG[0]: {"description": BIO_TOO_LONG[1]}},
)
def update_profile(
    body: UpdateProfileRequest,
    user: Annotated[User, Depends(current_user)],
    session: Annotated[Session, Depends(get_db)],
) -> UpdateProfileResponse:
    update_bio(session, user, body.bio)
    session.commit()
    return UpdateProfileResponse(bio=user.bio or "")


@router.put(
    "/me/avatar",
    responses={
        AVATAR_TOO_LARGE[0]: {"description": AVATAR_TOO_LARGE[1]},
        UNSUPPORTED_AVATAR_TYPE[0]: {"description": UNSUPPORTED_AVATAR_TYPE[1]},
    },
)
async def update_avatar(
    avatar: Annotated[UploadFile, File()],
    user: Annotated[User, Depends(current_user)],
    session: Annotated[Session, Depends(get_db)],
) -> AvatarUploadResponse:
    content = await avatar.read()
    update_avatar_service(
        session,
        user,
        content=content,
        content_type=avatar.content_type,
        filename=avatar.filename,
    )
    session.commit()
    return AvatarUploadResponse(avatar_url=user.avatar_url or "")
