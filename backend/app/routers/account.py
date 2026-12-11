"""Account deletion: DELETE /me.

Implements AC-014: the logged-in caller can delete/anonymise their account, profile,
photos and personal data, and end their sessions. Authentication (and the 401 it raises
when the caller has no valid session) is handled by `current_user` (app/auth.py), reused
here rather than duplicated.
"""

from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.auth import current_user
from app.database import get_db
from app.models import User
from app.schemas import DeleteAccountResponse
from app.services import delete_account as delete_account_service

router = APIRouter(tags=["Account"])


@router.delete("/me")
def delete_account(
    user: Annotated[User, Depends(current_user)],
    session: Annotated[Session, Depends(get_db)],
) -> DeleteAccountResponse:
    delete_account_service(session, user)
    session.commit()
    return DeleteAccountResponse(deleted=True)
