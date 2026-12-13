"""Report a photo or comment: POST /reports.

Implements AC-047 (a report, optionally with a reason, is recorded and added to the
admin moderation queue) and AC-048 (reporting the same photo or comment a second time
is rejected with ALREADY_REPORTED instead of creating a duplicate). Authentication
(and the 401 it raises when the caller has no valid session) is handled by
`current_user` (app/auth.py).
"""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.auth import current_user
from app.database import get_db
from app.errors import (
    ALREADY_REPORTED,
    REPORT_TARGET_NOT_FOUND,
    UNSUPPORTED_REPORT_TARGET_TYPE,
)
from app.models import User
from app.schemas import ReportRequest, ReportResponse
from app.services import REPORT_TARGET_TYPES, create_report

router = APIRouter(tags=["Reports"])


@router.post(
    "/reports",
    status_code=201,
    responses={
        UNSUPPORTED_REPORT_TARGET_TYPE[0]: {"description": UNSUPPORTED_REPORT_TARGET_TYPE[1]},
        REPORT_TARGET_NOT_FOUND[0]: {"description": REPORT_TARGET_NOT_FOUND[1]},
        ALREADY_REPORTED[0]: {"description": ALREADY_REPORTED[1]},
    },
)
def create_report_route(
    body: ReportRequest,
    user: Annotated[User, Depends(current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> ReportResponse:
    if body.target_type not in REPORT_TARGET_TYPES:
        raise HTTPException(*UNSUPPORTED_REPORT_TARGET_TYPE)
    report = create_report(db, user, body.target_type, body.target_id, body.reason)
    db.commit()
    return ReportResponse(
        id=report.id,
        target_type=report.target_type,
        target_id=report.target_id,
        reason=report.reason,
        status=report.status,
        created_at=report.created_at,
    )
