"""Pydantic request and response models.

One pair per entity in the approved data model, plus the placeholder every
generated route returns until it has been implemented. Every model is an ApiModel,
so its JSON uses camelCase names (app/api_model.py).
"""

from datetime import datetime

from pydantic import Field

from app.api_model import ApiModel


class StubResponse(ApiModel):
    """What a generated route returns until someone implements it.

    A stub that returns a typed body rather than raising keeps the service
    startable and its OpenAPI document complete, so the frontend can be built
    against the agreed shape while the handlers are still being written.
    """

    endpoint: str
    status: str = "not_implemented"
    detail: str = "Scaffolded from the approved API spec; no behaviour yet."


class UserCreate(ApiModel):
    email: str
    role: str


class UserRead(ApiModel):
    id: str
    email: str
    role: str


class SignupRequest(ApiModel):
    email: str
    username: str
    password: str
    age_confirmed: bool


class SignupResponse(ApiModel):
    id: str
    email: str
    username: str
    verification_email_sent: bool = True


class VerifyEmailResponse(ApiModel):
    email: str
    verified: bool = True


class ResendVerificationRequest(ApiModel):
    email: str


class ResendVerificationResponse(ApiModel):
    verification_email_sent: bool = True


class LogoutResponse(ApiModel):
    """What POST /auth/logout returns once the current session token is revoked."""

    revoked: bool = True


class ForgotPasswordRequest(ApiModel):
    email: str


class ForgotPasswordResponse(ApiModel):
    """Always the same shape whether or not the email has an account (AC-009), so the
    response never reveals which emails are registered."""

    reset_email_sent: bool = True


class ResetPasswordRequest(ApiModel):
    token: str
    new_password: str = Field(min_length=1)


class ResetPasswordResponse(ApiModel):
    """What POST /auth/password/reset returns once the password hash is updated and the
    account's prior sessions are revoked (AC-010, AC-009)."""

    password_reset: bool = True


class DeleteAccountResponse(ApiModel):
    """What DELETE /me returns once the account, profile, photos and personal data are
    removed or anonymised and the caller's sessions are revoked (AC-014)."""

    deleted: bool = True


class PublicProfileResponse(ApiModel):
    """What GET /users/{username} returns: the public profile fields a visitor sees
    (AC-016). Never returned for a banned or deleted account (AC-016's "hidden if
    banned or deleted"); that username reads as USER_NOT_FOUND instead."""

    username: str
    avatar_url: str | None = None
    bio: str | None = None
    follower_count: int
    following_count: int


class PhotoThumbnail(ApiModel):
    """One tile of a user's photo grid (AC-016)."""

    id: str
    thumbnail_url: str | None = None
    created_at: datetime


class PhotoGridResponse(ApiModel):
    """What GET /users/{username}/photos returns: the user's photo thumbnails, newest
    first (AC-016). An empty list is the empty-state of AC-017, not an error."""

    photos: list[PhotoThumbnail]
    next_cursor: str | None = None


class UpdateProfileRequest(ApiModel):
    """What PATCH /me/profile accepts: the caller's new bio (AC-018). A bio longer than
    the allowed length is rejected with BIO_TOO_LONG (AC-019) rather than enforced here,
    so the error response can state the maximum length."""

    bio: str


class UpdateProfileResponse(ApiModel):
    """What PATCH /me/profile returns once the bio is saved (AC-018)."""

    bio: str


class AvatarUploadResponse(ApiModel):
    """What PUT /me/avatar returns once the uploaded JPG/PNG avatar is saved (AC-018)."""

    avatar_url: str


class PhotoUploadResponse(ApiModel):
    """What POST /photos returns once a valid JPG/PNG upload within the size and caption
    limits is accepted (AC-020): the new photo's id, queued for the resize job that makes
    it "ready"."""

    id: str
    status: str = "processing"


class DeletePhotoResponse(ApiModel):
    """What DELETE /photos/{id} returns once the photo and its stored versions are
    removed (AC-025)."""

    id: str
    deleted: bool = True


class PhotoDetailResponse(ApiModel):
    """What GET /photos/{id} returns: the photo detail view (AC-024). Shows the
    display-sized version (not the thumbnail) once processing has produced one
    (AC-023); while the photo is still processing, or if processing failed,
    `display_url` and `thumbnail_url` are both null."""

    id: str
    caption: str
    status: str
    author_username: str
    display_url: str | None = None
    thumbnail_url: str | None = None
    like_count: int
    comment_count: int
    viewer_has_liked: bool
    created_at: datetime


class LikeResponse(ApiModel):
    """What POST /photos/{id}/likes returns once the caller's like is recorded (AC-034).
    Liking an already-liked photo is a no-op (AC-035): the response still reflects the
    current, unchanged like count and `viewer_has_liked` true."""

    id: str
    like_count: int
    viewer_has_liked: bool = True


class UnlikeResponse(ApiModel):
    """What DELETE /photos/{id}/likes returns once the caller's like (if any) is removed
    (AC-036). Removing a like that was never given is a no-op: the response still
    reflects the current, unchanged like count and `viewer_has_liked` false."""

    id: str
    like_count: int
    viewer_has_liked: bool = False


class FeedPhoto(ApiModel):
    """One photo in the caller's home feed (AC-030): a followed user's ready photo with
    the caption, like count and comment count shown alongside it."""

    id: str
    author_username: str
    thumbnail_url: str | None = None
    caption: str
    like_count: int
    comment_count: int
    created_at: datetime


class FeedResponse(ApiModel):
    """What GET /feed returns: the caller's followed users' ready photos, newest first
    (AC-030), cursor paginated for infinite scroll. When there is nothing to show -
    following no one, or no followed user has posted - `photos` is empty and
    `empty_state_message` carries the prompt to find and follow users (AC-031)."""

    photos: list[FeedPhoto]
    next_cursor: str | None = None
    empty_state_message: str | None = None


class SearchUsersResponse(ApiModel):
    """What GET /search/users returns: public profiles whose username or name matches
    the search term (AC-040). An empty list is the no-results empty-state of AC-041,
    not an error."""

    profiles: list[PublicProfileResponse]
    empty_state_message: str | None = None


class FollowResponse(ApiModel):
    """What POST /users/{username}/follow returns (AC-027). Following your own username
    is a no-op (AC-029): `following` reads false and no relationship is created."""

    username: str
    following: bool = True


class UnfollowResponse(ApiModel):
    """What DELETE /users/{username}/follow returns once the follow relationship (if
    any) is removed (AC-028)."""

    username: str
    following: bool = False


class AddCommentRequest(ApiModel):
    """What POST /photos/{id}/comments accepts: the caller's plain-text comment
    (AC-037). A comment longer than the allowed length, or an empty one, is rejected
    with COMMENT_TOO_LONG or COMMENT_EMPTY (AC-038) rather than enforced here, so the
    error response can state the length rule."""

    comment: str


class CommentResponse(ApiModel):
    """One comment on a photo, as it appears in the flat (non-threaded) list on that
    photo, attributed to its author (AC-037)."""

    id: str
    photo_id: str
    comment: str
    author_username: str
    created_at: datetime


class CommentListResponse(ApiModel):
    """What GET /photos/{id}/comments returns: the photo's comments in a flat,
    non-threaded list (AC-037)."""

    comments: list[CommentResponse]


class DeleteCommentResponse(ApiModel):
    """What DELETE /comments/{id} returns once the comment is removed from the list
    (AC-039)."""

    id: str
    deleted: bool = True


class NotificationResponse(ApiModel):
    """One in-app notification describing another user's action (AC-044): that they
    followed the recipient, liked one of the recipient's photos, or commented on one.
    `photo_id` and `photo_caption` are set for a like or comment notification and null
    for a follow notification. Delivered in-app only (AC-046): there is no related
    email to describe here."""

    id: str
    type: str
    actor_username: str
    photo_id: str | None = None
    photo_caption: str | None = None
    is_read: bool
    created_at: datetime


class ReportRequest(ApiModel):
    """What POST /reports accepts: the kind and id of the photo or comment the caller
    finds objectionable, with an optional reason (AC-047). `target_type` must be
    `"photo"` or `"comment"`; anything else is rejected with
    UNSUPPORTED_REPORT_TARGET_TYPE."""

    target_type: str
    target_id: str
    reason: str | None = None


class ReportResponse(ApiModel):
    """What POST /reports returns once the report is recorded and added to the admin
    moderation queue (AC-047). Reporting the same target a second time is rejected
    with ALREADY_REPORTED instead of returning this (AC-048)."""

    id: str
    target_type: str
    target_id: str
    reason: str | None = None
    status: str = "open"
    created_at: datetime


class ModerationReportItem(ApiModel):
    """One open report in the admin moderation queue (AC-049): the reported photo or
    comment it targets, who reported it and why. `target_type` is `"photo"` or
    `"comment"`; `target_id` is what GET /photos/{id} or GET /photos/{id}/comments
    opens to review the full item."""

    report_id: str
    target_type: str
    target_id: str
    reason: str | None = None
    reporter_username: str
    status: str
    created_at: datetime


class ModerationQueueResponse(ApiModel):
    """What GET /admin/moderation/queue returns: every open report on a photo or
    comment, admin only (AC-049, AC-051)."""

    reports: list[ModerationReportItem]


class ModerationRemoveResponse(ApiModel):
    """What POST /admin/moderation/{target_type}/{target_id}/remove returns once the
    photo or comment is removed from every public view and its open reports are
    resolved (AC-050)."""

    target_type: str
    target_id: str
    removed: bool = True
    reports_resolved: int = 0


class NotificationListResponse(ApiModel):
    """What GET /notifications returns: the caller's notifications newest first
    (AC-045). Fetching them marks every notification returned as read, so the
    `is_read` each carries reflects the state right after this call, not before it."""

    notifications: list[NotificationResponse]
