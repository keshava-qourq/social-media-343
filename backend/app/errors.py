"""Error codes the API returns, one constant per error an endpoint declares.

Each constant pairs the HTTP status with a short, stable message so the frontend and
the tests can rely on both. Raise with `HTTPException(status, message)` using these.
"""

from fastapi import status

EMAIL_ALREADY_REGISTERED = (status.HTTP_409_CONFLICT, "This email is already registered.")
USERNAME_ALREADY_TAKEN = (status.HTTP_409_CONFLICT, "This username is already taken.")
PASSWORD_TOO_WEAK = (
    status.HTTP_422_UNPROCESSABLE_ENTITY,
    "Password does not meet the strength requirements.",
)
AGE_NOT_CONFIRMED = (
    status.HTTP_422_UNPROCESSABLE_ENTITY,
    "You must confirm you are at least 13 years old to sign up.",
)
INVALID_VERIFICATION_TOKEN = (
    status.HTTP_400_BAD_REQUEST,
    "This verification link is invalid.",
)
VERIFICATION_LINK_EXPIRED = (
    status.HTTP_410_GONE,
    "This verification link is no longer valid. Request a new one.",
)
INVALID_CREDENTIALS = (
    status.HTTP_401_UNAUTHORIZED,
    "Incorrect email or password.",
)
ACCOUNT_BANNED = (
    status.HTTP_403_FORBIDDEN,
    "This account has been banned.",
)
NO_ACTIVE_SESSION = (
    status.HTTP_401_UNAUTHORIZED,
    "There is no active session to log out.",
)
INVALID_RESET_TOKEN = (
    status.HTTP_400_BAD_REQUEST,
    "This reset link is invalid.",
)
RESET_LINK_EXPIRED = (
    status.HTTP_410_GONE,
    "This reset link is no longer valid. Request a new one.",
)
USER_NOT_FOUND = (
    status.HTTP_404_NOT_FOUND,
    "No such user.",
)
BIO_MAX_LENGTH = 160
BIO_TOO_LONG = (
    status.HTTP_422_UNPROCESSABLE_ENTITY,
    f"Bio must be {BIO_MAX_LENGTH} characters or fewer.",
)
AVATAR_MAX_SIZE_MB = 2
AVATAR_TOO_LARGE = (
    status.HTTP_422_UNPROCESSABLE_ENTITY,
    f"Avatar exceeds the {AVATAR_MAX_SIZE_MB}MB size limit.",
)
UNSUPPORTED_AVATAR_TYPE = (
    status.HTTP_422_UNPROCESSABLE_ENTITY,
    "Avatar must be a JPG or PNG image.",
)
PHOTO_MAX_SIZE_MB = 5
INVALID_PHOTO_FILE = (
    status.HTTP_400_BAD_REQUEST,
    f"Only JPG or PNG files up to {PHOTO_MAX_SIZE_MB}MB are allowed.",
)
CAPTION_MAX_LENGTH = 2200
CAPTION_TOO_LONG = (
    status.HTTP_400_BAD_REQUEST,
    f"Caption must be {CAPTION_MAX_LENGTH} characters or fewer.",
)
PHOTO_NOT_FOUND = (
    status.HTTP_404_NOT_FOUND,
    "No such photo.",
)
PHOTO_NOT_OWNED = (
    status.HTTP_403_FORBIDDEN,
    "You can only delete your own photos.",
)
COMMENT_MAX_LENGTH = 2200
COMMENT_TOO_LONG = (
    status.HTTP_422_UNPROCESSABLE_ENTITY,
    f"Comment must be {COMMENT_MAX_LENGTH} characters or fewer.",
)
COMMENT_EMPTY = (
    status.HTTP_422_UNPROCESSABLE_ENTITY,
    "Comment cannot be empty.",
)
COMMENT_NOT_FOUND = (
    status.HTTP_404_NOT_FOUND,
    "No such comment.",
)
COMMENT_NOT_OWNED = (
    status.HTTP_403_FORBIDDEN,
    "You can only delete your own comment, or a comment on your own photo.",
)
UNSUPPORTED_REPORT_TARGET_TYPE = (
    status.HTTP_400_BAD_REQUEST,
    "A report's target_type must be 'photo' or 'comment'.",
)
REPORT_TARGET_NOT_FOUND = (
    status.HTTP_404_NOT_FOUND,
    "No such photo or comment to report.",
)
ALREADY_REPORTED = (
    status.HTTP_409_CONFLICT,
    "already_reported: you have already reported this item.",
)
MODERATION_TARGET_NOT_FOUND = (
    status.HTTP_404_NOT_FOUND,
    "No such photo or comment to remove.",
)
