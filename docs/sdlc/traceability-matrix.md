# Traceability Matrix

> Maintained by QuorQ AI SDLC. Text between `sdlc:auto` markers is regenerated; anything outside them is yours and is kept.

<!-- sdlc:auto:start legend -->
Built from recorded links, not written by a model: requirement key → plan item (`source_stable_key`) → development ticket (`stable_key`) → the ticket's test steps → the last live deployment that started after the work finished. **AC tests** counts the story's acceptance criteria that have a test case, and those whose test cases all passed in the latest finished E2E run. **Tests** counts the tests written for the story, and **Result** how many last passed, how many failed and when, as of this page's generation; the Documentation tab shows them live.
<!-- sdlc:auto:end legend -->

<!-- sdlc:auto:start matrix -->
| Requirement | Epic | Title | Plan items | Sprint | Design | Code | Commits | Ticket | Test step | Tests | Result | AC tests | Deployed |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| US-001 | EPIC-001 | Sign up with email and password | US-001 | 1 | POST /auth/signup, api, db, email, email_tokens, users | backend/alembic/versions/0002_users_email_tokens.py, backend/app/auth.py, backend/app/errors.py, backend/app/main.py, backend/app/models.py +32 more | cfce724 | delivered | succeeded | 0 | No tests | 0/3 tested · 0/3 passing | b7f43bd2dd98 |
| US-002 | EPIC-001 | Verify email address | US-002 | 1 | GET /auth/verify, POST /auth/verify/resend, api, db, email, email_tokens, users | backend/alembic/versions/0003_email_verification.py, backend/app/errors.py, backend/app/main.py, backend/app/models.py, backend/app/routers/auth.py +8 more | 3b5342a | delivered | succeeded | 0 | No tests | 0/2 tested · 0/2 passing | b7f43bd2dd98 |
| US-003 | EPIC-001 | Log in and log out | US-003 | 1 | POST /auth/login, POST /auth/logout, api, db, sessions, users | backend/alembic/versions/0004_sessions_and_ban.py, backend/app/auth.py, backend/app/errors.py, backend/app/main.py, backend/app/models.py +10 more | 5161f50 | delivered | succeeded | 0 | No tests | 0/3 tested · 0/3 passing | b7f43bd2dd98 |
| US-004 | EPIC-001 | Reset a forgotten password | US-004 | 1 | POST /auth/password/forgot, POST /auth/password/reset, api, db, email, email_tokens, users | backend/app/auth.py, backend/app/errors.py, backend/app/main.py, backend/app/routers/password_reset.py, backend/app/schemas.py +7 more | 9de878e | delivered | succeeded | 0 | No tests | 0/3 tested · 0/3 passing | b7f43bd2dd98 |
| US-005 | EPIC-001 | Session security the user can verify | US-005 | 2 | api, db, sessions | — | — | not started | not run | 0 | No tests | 0/2 tested · 0/2 passing | — |
| US-006 | EPIC-001 | Delete my account and data | US-006 | 2 | DELETE /me, api, db, photos, sessions, users | — | — | not started | not run | 0 | No tests | 0/2 tested · 0/2 passing | — |
| US-023 | EPIC-001 | Fix input focus loss on sign-in and create-account forms | US-023 | 6 | — | — | — | not started | not run | 0 | No tests | 0/4 tested · 0/4 passing | — |
| US-024 | EPIC-001 | Fix input focus loss on the password reset form | US-024 | 6 | — | — | — | not started | not run | 0 | No tests | 0/2 tested · 0/2 passing | — |
| US-026 | EPIC-001 | Automated typing regression test for the auth page | US-026 | 6 | — | — | — | not started | not run | 0 | No tests | 0/3 tested · 0/3 passing | — |
| US-007 | EPIC-002 | View a public profile | US-007 | 2 | GET /users/{username}, GET /users/{username}/photos, api, db, follows, photos, users | — | — | not started | not run | 0 | No tests | 0/2 tested · 0/2 passing | — |
| US-008 | EPIC-002 | Edit my profile | US-008 | 2 | PATCH /me/profile, PUT /me/avatar, api, s3, spa, users | — | — | not started | not run | 0 | No tests | 0/2 tested · 0/2 passing | — |
| US-025 | EPIC-002 | Fix input focus loss on the edit-profile bio field | US-025 | 6 | — | — | — | not started | not run | 0 | No tests | 0/2 tested · 0/2 passing | — |
| US-009 | EPIC-003 | Upload a photo with a caption | US-009, US-009-T1, US-009-T2, US-009-T3, US-009-T4 | 3 | POST /photos, api, db, photos, s3, spa | — | — | not started | not run | 0 | No tests | 0/3 tested · 0/3 passing | — |
| US-010 | EPIC-003 | Server-side image processing into display and thumbnail versions | US-010, US-010-T1, US-010-T2, US-010-T3, US-010-T4 | 4 | GET /photos/{id}, api, photos, queue, s3, worker | — | — | not started | not run | 0 | No tests | 0/2 tested · 0/2 passing | — |
| US-011 | EPIC-003 | Delete my own photo | US-011 | 3 | DELETE /photos/{id}, api, db, photos, s3 | — | — | not started | not run | 0 | No tests | 0/2 tested · 0/2 passing | — |
| US-012 | EPIC-004 | Follow and unfollow a user | US-012 | 2 | DELETE /users/{username}/follow, POST /users/{username}/follow, api, db, follows, users | — | — | not started | not run | 0 | No tests | 0/3 tested · 0/3 passing | — |
| US-013 | EPIC-005 | View my home feed newest first | US-013 | 3 | GET /feed, api, comments, db, follows, likes, photos | — | — | not started | not run | 0 | No tests | 0/2 tested · 0/2 passing | — |
| US-014 | EPIC-005 | Load more feed items via infinite scroll | US-014 | 4 | GET /feed, api, photos, spa | — | — | not started | not run | 0 | No tests | 0/2 tested · 0/2 passing | — |
| US-015 | EPIC-006 | Like and unlike a photo once per user | US-015 | 4 | DELETE /photos/{id}/likes, POST /photos/{id}/likes, api, db, likes | — | — | not started | not run | 0 | No tests | 0/3 tested · 0/3 passing | — |
| US-016 | EPIC-006 | Comment on a photo | US-016 | 4 | DELETE /comments/{id}, GET /photos/{id}/comments, POST /photos/{id}/comments, api, comments, db | — | — | not started | not run | 0 | No tests | 0/3 tested · 0/3 passing | — |
| US-017 | EPIC-007 | Search for users by username or name | US-017 | 3 | GET /search/users, api, db, users | — | — | not started | not run | 0 | No tests | 0/2 tested · 0/2 passing | — |
| US-018 | EPIC-007 | Browse the explore page | US-018 | 4 | GET /explore, api, photos, spa | — | — | not started | not run | 0 | No tests | 0/2 tested · 0/2 passing | — |
| US-019 | EPIC-008 | Receive in-app notifications for follows, likes and comments | US-019 | 5 | GET /notifications, api, db, notifications | — | — | not started | not run | 0 | No tests | 0/3 tested · 0/3 passing | — |
| US-020 | EPIC-009 | Report a photo or comment | US-020 | 5 | POST /reports, api, db, reports | — | — | not started | not run | 0 | No tests | 0/2 tested · 0/2 passing | — |
| US-021 | EPIC-009 | Review the moderation queue and remove content | US-021 | 5 | GET /admin/moderation/queue, POST /admin/moderation/{target_type}/{target_id}/remove, api, comments, db, photos, reports | — | — | not started | not run | 0 | No tests | 0/3 tested · 0/3 passing | — |
| US-022 | EPIC-009 | Ban a user | US-022 | 5 | POST /admin/users/{id}/ban, api, db, sessions, users | — | — | not started | not run | 0 | No tests | 0/2 tested · 0/2 passing | — |
<!-- sdlc:auto:end matrix -->
