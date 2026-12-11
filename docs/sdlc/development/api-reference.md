# API Reference

> Maintained by QuorQ AI SDLC. Text between `sdlc:auto` markers is regenerated; anything outside them is yours and is kept.

<!-- sdlc:auto:start endpoints -->
| Method | Path | Handler | Source | Summary |
|---|---|---|---|---|
| POST | /admin/users/{user_id}/ban | ban_user | `backend/app/routers/sessions.py:61` | — |
| POST | /auth/login | login | `backend/app/auth.py:233` | — |
| POST | /auth/logout | logout | `backend/app/routers/sessions.py:48` | — |
| GET | /auth/me | me | `backend/app/auth.py:247` | — |
| POST | /auth/password/forgot | forgot_password | `backend/app/routers/password_reset.py:27` | — |
| POST | /auth/password/reset | reset_password | `backend/app/routers/password_reset.py:39` | — |
| POST | /auth/signup | signup | `backend/app/routers/signup.py:26` | — |
| GET | /auth/verify | verify_email | `backend/app/routers/auth.py:25` | — |
| POST | /auth/verify/resend | resend_verification | `backend/app/routers/auth.py:40` | — |
| DELETE | /comments/{id} | delete_comment | `backend/app/routers/comments.py:90` | — |
| GET | /feed | get_feed | `backend/app/routers/feed.py:24` | — |
| GET | /health | health | `backend/app/main.py:114` | Liveness probe, and the only route here that is not a stub. |
| DELETE | /me | delete_account | `backend/app/routers/account.py:23` | — |
| PUT | /me/avatar | update_avatar | `backend/app/routers/profile.py:42` | — |
| PATCH | /me/profile | update_profile | `backend/app/routers/profile.py:28` | — |
| POST | /photos | upload_photo | `backend/app/routers/photos.py:65` | — |
| DELETE | /photos/{id} | delete_photo | `backend/app/routers/photos.py:128` | — |
| GET | /photos/{id} | get_photo | `backend/app/routers/photos.py:98` | — |
| GET | /photos/{id}/comments | list_comments | `backend/app/routers/comments.py:40` | — |
| POST | /photos/{id}/comments | add_comment | `backend/app/routers/comments.py:64` | — |
| DELETE | /photos/{id}/likes | unlike_photo | `backend/app/routers/photos.py:163` | — |
| POST | /photos/{id}/likes | like_photo | `backend/app/routers/photos.py:145` | — |
| GET | /users/{username} | get_public_profile_route | `backend/app/routers/users.py:37` | — |
| DELETE | /users/{username}/follow | unfollow_user | `backend/app/routers/follows.py:40` | — |
| POST | /users/{username}/follow | follow_user | `backend/app/routers/follows.py:26` | — |
| GET | /users/{username}/photos | get_user_photos | `backend/app/routers/users.py:55` | — |
<!-- sdlc:auto:end endpoints -->

<!-- sdlc:auto:start drift -->
**Designed but missing:**

- GET /admin/moderation/queue
- GET /explore
- GET /me
- GET /notifications
- GET /search/users
- POST /admin/moderation/{target_type}/{target_id}/remove
- POST /admin/users/{id}/ban
- POST /reports

**Code only:**

- GET /auth/me
- POST /admin/users/{user_id}/ban
<!-- sdlc:auto:end drift -->

<!-- sdlc:auto:start source -->
Generated from commit `09199c6`
<!-- sdlc:auto:end source -->
