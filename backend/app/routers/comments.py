"""Comments on a photo: GET/POST /photos/{id}/comments, DELETE /comments/{id}.

Implements AC-037 (a comment within the length limit appears in a flat, non-threaded
list on that photo, attributed to its author), AC-038 (an overlong or empty comment is
rejected and the length rule is stated) and AC-039 (the comment's author, or the owner
of the photo it was posted on, can delete it). Authentication (and the 401 it raises
when the caller has no valid session) is handled by `current_user` (app/auth.py), reused
here rather than duplicated. Validation, storage and the ownership check belong to
app/services.py.
"""

from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.auth import current_user
from app.database import get_db
from app.errors import (
    COMMENT_EMPTY,
    COMMENT_NOT_FOUND,
    COMMENT_NOT_OWNED,
    COMMENT_TOO_LONG,
    PHOTO_NOT_FOUND,
)
from app.models import User
from app.schemas import (
    AddCommentRequest,
    CommentListResponse,
    CommentResponse,
    DeleteCommentResponse,
)
from app.services import add_comment as add_comment_service
from app.services import delete_comment as delete_comment_service
from app.services import list_comments as list_comments_service

router = APIRouter(tags=["Comments"])


@router.get(
    "/photos/{id}/comments",
    responses={PHOTO_NOT_FOUND[0]: {"description": PHOTO_NOT_FOUND[1]}},
)
def list_comments(
    id: str,
    user: Annotated[User, Depends(current_user)],
    session: Annotated[Session, Depends(get_db)],
) -> CommentListResponse:
    entries = list_comments_service(session, id)
    return CommentListResponse(
        comments=[
            CommentResponse(
                id=entry.comment.id,
                photo_id=entry.comment.photo_id,
                comment=entry.comment.body,
                author_username=entry.author_username,
                created_at=entry.comment.created_at,
            )
            for entry in entries
        ]
    )


@router.post(
    "/photos/{id}/comments",
    status_code=201,
    responses={
        PHOTO_NOT_FOUND[0]: {"description": PHOTO_NOT_FOUND[1]},
        COMMENT_TOO_LONG[0]: {"description": COMMENT_TOO_LONG[1]},
        COMMENT_EMPTY[0]: {"description": COMMENT_EMPTY[1]},
    },
)
def add_comment(
    id: str,
    body: AddCommentRequest,
    user: Annotated[User, Depends(current_user)],
    session: Annotated[Session, Depends(get_db)],
) -> CommentResponse:
    new_comment = add_comment_service(session, user, id, body.comment)
    session.commit()
    return CommentResponse(
        id=new_comment.id,
        photo_id=new_comment.photo_id,
        comment=new_comment.body,
        author_username=user.username,
        created_at=new_comment.created_at,
    )


@router.delete(
    "/comments/{id}",
    responses={
        COMMENT_NOT_FOUND[0]: {"description": COMMENT_NOT_FOUND[1]},
        COMMENT_NOT_OWNED[0]: {"description": COMMENT_NOT_OWNED[1]},
    },
)
def delete_comment(
    id: str,
    user: Annotated[User, Depends(current_user)],
    session: Annotated[Session, Depends(get_db)],
) -> DeleteCommentResponse:
    delete_comment_service(session, user, id)
    session.commit()
    return DeleteCommentResponse(id=id, deleted=True)
