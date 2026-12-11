"""In-app notifications: GET /notifications.

Implements AC-045 (the caller's notifications, newest first, marked as read once
opened) building on the notifications created for AC-044 (follow, like and comment
actions) and delivered in-app only per AC-046. Authentication (and the 401 it raises
when the caller has no valid session) is handled by `current_user` (app/auth.py). This
module stays a thin translation from HTTP to the service layer (app/services.py); the
listing and mark-as-read behaviour is implemented there, not here.
"""

from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.auth import current_user
from app.database import get_db
from app.models import User
from app.schemas import NotificationListResponse, NotificationResponse
from app.services import list_notifications as list_notifications_service

router = APIRouter(tags=["Notifications"])


@router.get("/notifications")
def list_notifications(
    user: Annotated[User, Depends(current_user)],
    session: Annotated[Session, Depends(get_db)],
) -> NotificationListResponse:
    entries = list_notifications_service(session, user)
    session.commit()
    return NotificationListResponse(
        notifications=[
            NotificationResponse(
                id=entry.notification.id,
                type=entry.notification.type,
                actor_username=entry.actor_username,
                photo_id=entry.notification.photo_id,
                photo_caption=entry.photo_caption,
                is_read=entry.notification.is_read,
                created_at=entry.notification.created_at,
            )
            for entry in entries
        ]
    )
