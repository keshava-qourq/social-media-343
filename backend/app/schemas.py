"""Pydantic request and response models.

One pair per entity in the approved data model, plus the placeholder every
generated route returns until it has been implemented. Every model is an ApiModel,
so its JSON uses camelCase names (app/api_model.py).
"""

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
