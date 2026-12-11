# API Reference

> Maintained by QuorQ AI SDLC. Text between `sdlc:auto` markers is regenerated; anything outside them is yours and is kept.

<!-- sdlc:auto:start endpoints -->
| Method | Path | Handler | Source | Summary |
|---|---|---|---|---|
| POST | /auth/login | login | `backend/app/auth.py:219` | — |
| POST | /auth/logout | logout | `backend/app/routers/sessions.py:29` | — |
| GET | /auth/me | me | `backend/app/auth.py:233` | — |
| POST | /auth/password/forgot | forgot_password | `backend/app/routers/password_reset.py:27` | — |
| POST | /auth/password/reset | reset_password | `backend/app/routers/password_reset.py:39` | — |
| POST | /auth/signup | signup | `backend/app/routers/signup.py:26` | — |
| GET | /auth/verify | verify_email | `backend/app/routers/auth.py:25` | — |
| POST | /auth/verify/resend | resend_verification | `backend/app/routers/auth.py:40` | — |
| GET | /health | health | `backend/app/main.py:94` | Liveness probe, and the only route here that is not a stub. |
<!-- sdlc:auto:end endpoints -->

<!-- sdlc:auto:start drift -->
**Designed but missing:**

- DELETE /comments/{id}
- DELETE /me
- DELETE /photos/{id}
- DELETE /photos/{id}/likes
- DELETE /users/{username}/follow
- GET /admin/moderation/queue
- GET /explore
- GET /feed
- GET /me
- GET /notifications
- GET /photos/{id}
- GET /photos/{id}/comments
- GET /search/users
- GET /users/{username}
- GET /users/{username}/photos
- PATCH /me/profile
- POST /admin/moderation/{target_type}/{target_id}/remove
- POST /admin/users/{id}/ban
- POST /photos
- POST /photos/{id}/comments
- POST /photos/{id}/likes
- POST /reports
- POST /users/{username}/follow
- PUT /me/avatar

**Code only:**

- GET /auth/me
<!-- sdlc:auto:end drift -->

<!-- sdlc:auto:start source -->
Generated from commit `b7f43bd`
<!-- sdlc:auto:end source -->
