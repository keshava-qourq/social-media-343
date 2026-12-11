"""Admin moderation queue: list open reports and remove reported content.

Implements AC-049 (an admin sees open reports for photos and comments, with their
report reasons, and can open each item through its `target_id` with GET /photos/{id}
or GET /photos/{id}/comments), AC-050 (removing an item hides it from every public view
and resolves the related reports) and AC-051 (a regular user, or an unauthenticated
caller, is denied). Admin enforcement is `require_admin` (app/auth.py): a signed-in
non-admin gets 403, an unauthenticated caller gets 401.
"""

from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.auth import require_admin
from app.database import get_db
from app.errors import MODERATION_TARGET_NOT_FOUND, UNSUPPORTED_REPORT_TARGET_TYPE
from app.models import User
from app.schemas import ModerationQueueResponse, ModerationRemoveResponse, ModerationReportItem
from app.services import list_open_reports
from app.services import remove_moderated_content as remove_moderated_content_service

router = APIRouter(tags=["Moderation"])


@router.get("/admin/moderation/queue")
def list_moderation_queue(
    _admin: Annotated[User, Depends(require_admin)],
    session: Annotated[Session, Depends(get_db)],
) -> ModerationQueueResponse:
    entries = list_open_reports(session)
    return ModerationQueueResponse(
        reports=[
            ModerationReportItem(
                report_id=entry.report.id,
                target_type=entry.report.target_type,
                target_id=entry.report.target_id,
                reason=entry.report.reason,
                reporter_username=entry.reporter_username,
                status=entry.report.status,
                created_at=entry.report.created_at,
            )
            for entry in entries
        ]
    )


@router.post(
    "/admin/moderation/{target_type}/{target_id}/remove",
    responses={
        UNSUPPORTED_REPORT_TARGET_TYPE[0]: {"description": UNSUPPORTED_REPORT_TARGET_TYPE[1]},
        MODERATION_TARGET_NOT_FOUND[0]: {"description": MODERATION_TARGET_NOT_FOUND[1]},
    },
)
def remove_moderated_content(
    target_type: str,
    target_id: str,
    _admin: Annotated[User, Depends(require_admin)],
    session: Annotated[Session, Depends(get_db)],
) -> ModerationRemoveResponse:
    reports_resolved = remove_moderated_content_service(session, target_type, target_id)
    session.commit()
    return ModerationRemoveResponse(
        target_type=target_type,
        target_id=target_id,
        removed=True,
        reports_resolved=reports_resolved,
    )
