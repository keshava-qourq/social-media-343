# API Reference

> Maintained by QuorQ AI SDLC. Text between `sdlc:auto` markers is regenerated; anything outside them is yours and is kept.

<!-- sdlc:auto:start endpoints -->
| Method | Path | Handler | Source | Summary |
|---|---|---|---|---|
| POST | /auth/login | login | `backend/app/auth.py:130` | — |
| GET | /auth/me | me | `backend/app/auth.py:138` | — |
| GET | /health | health | `backend/app/main.py:88` | Liveness probe, and the only route here that is not a stub. |
<!-- sdlc:auto:end endpoints -->

<!-- sdlc:auto:start drift -->
**Designed but missing:**

- DELETE /comments/{id}
- DELETE /me
- DELETE /photos/{id}
- DELETE /photos/{id}/likes
- DELETE /users/{username}/follow
- GET /admin/moderation/queue
- GET /auth/verify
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
- POST /auth/logout
- POST /auth/password/forgot
- POST /auth/password/reset
- POST /auth/signup
- POST /auth/verify/resend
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
Generated from commit `039a574`
<!-- sdlc:auto:end source -->
