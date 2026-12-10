# Architecture

> Maintained by QuorQ AI SDLC. Text between `sdlc:auto` markers is regenerated; anything outside them is yours and is kept.

<!-- sdlc:auto:start narrative -->
## Overview

### ARCH-OVERVIEW · approved · source: architecture:summary

Lightweight Instagram-style app: React 19 SPA calling a FastAPI JSON API over HTTPS, PostgreSQL 16 system of record, S3+CDN photo storage with a Redis-backed Pillow worker doing async resizing, opaque-token sessions, SendGrid for transactional email only. Sized for hundreds to a few thousand users.

Approved architecture, version 1. Covers auth/sessions, profiles, photo upload with background display/thumbnail generation, follow/feed, likes/comments with in-app notifications, search, explore, and an admin moderation/ban flow. Authentication uses server-side opaque-token sessions returned in the login response body and sent by the SPA as Authorization: Bearer, because the SPA and API are on separate origins. SendGrid is scoped strictly to verification and password-reset email -- explicitly not used for activity alerts.

**Related:** ARCH-COMP-SPA, ARCH-COMP-API, ARCH-COMP-WORKER, ARCH-COMP-DB, ARCH-COMP-QUEUE, ARCH-COMP-S3, ARCH-COMP-EMAIL

### ARCH-COMP-SPA · approved · source: architecture:components.spa

React 19 single-page app providing the full responsive UI: signup/login, profiles, upload, infinite-scroll feed, likes/comments, search/explore, notifications, and admin moderation.

Component: Web SPA (React 19). Mobile-friendly, image-heavy UI. Stores the opaque session token client-side and attaches it as Authorization: Bearer on every API call.

**Related:** ARCH-TECH-FRONTEND

### ARCH-COMP-API · approved · source: architecture:components.api

FastAPI 0.115 JSON REST API covering auth/sessions, profiles, uploads, follows, feed, likes, comments, search, explore, notifications, reports and admin moderation.

Component: Backend API (FastAPI 0.115). Validates uploaded files and enqueues image-processing jobs; enforces ownership and admin authorization rules across all write endpoints.

**Related:** ARCH-TECH-BACKEND, ARCH-COMP-WORKER, ARCH-COMP-DB

### ARCH-COMP-WORKER · approved · source: architecture:components.worker

Background Python worker process that consumes resize jobs, generates display and thumbnail versions of uploaded photos with Pillow, and marks photos ready.

Component: Image Processing Worker (FastAPI 0.115 runtime, Python worker process using Pillow). Consumes jobs from the Redis queue, uploads generated versions to S3, then marks the photo row ready -- keeps the upload request fast by doing resize work off the request path.

**Related:** ARCH-COMP-QUEUE, ARCH-COMP-S3, ARCH-FLOW-UPLOAD

### ARCH-COMP-DB · approved · source: architecture:components.db

PostgreSQL 16 is the system of record for all relational data: users, sessions, follows, photos and S3 keys, likes, comments, notifications, reports and bans.

Component: PostgreSQL Database (PostgreSQL 16). Enforces uniqueness constraints (one like per user, unique email/username) and relational integrity at the database level; also powers username/name search.

**Related:** ARCH-TECH-DATABASE, ARCH-DATA-MODEL

### ARCH-COMP-QUEUE · approved · source: architecture:components.queue

Redis-backed job queue carrying image-resize tasks so photo upload requests return immediately.

Component: Job Queue (Redis 7, redis:7-alpine). Decouples upload intake from image processing.

**Related:** ARCH-COMP-WORKER, ARCH-FLOW-UPLOAD

### ARCH-COMP-S3 · approved · source: architecture:components.s3

Amazon S3 plus CloudFront provides durable storage and global CDN delivery for original, display and thumbnail image versions plus avatars.

Component: Photo Object Storage + CDN (Amazon S3 + CloudFront). Serves images publicly worldwide.

**Related:** ARCH-COMP-WORKER, ARCH-TECH-CLOUD

### ARCH-COMP-EMAIL · approved · source: architecture:components.email

SendGrid sends transactional account-verification and password-reset email only.

Component: Transactional Email (SendGrid). Explicitly not used for activity alerts (likes/comments/follows use in-app notifications instead).

**Related:** ARCH-FLOW-SIGNUP

### ARCH-FLOW-SIGNUP · approved · source: architecture:critical_paths.signup_verification

Visitor registers with unique email, unique username, password, and a 13+ age attestation; account verification happens via a single-use expiring emailed token.

Flow: Signup and email verification. Password is bcrypt-hashed before storage. A single-use, expiring verification token is created and a verification email is sent via SendGrid. Corresponds to endpoints POST /auth/signup, GET /auth/verify, POST /auth/verify/resend.

**Related:** ARCH-COMP-API, ARCH-COMP-DB, ARCH-COMP-EMAIL, ARCH-DATA-MODEL

### ARCH-FLOW-LOGIN · approved · source: architecture:critical_paths.login_session

Registered users log in to receive an opaque session token (returned in the response body) used as Authorization: Bearer on subsequent calls; logout, ban, or expiry revoke the session.

Flow: Login and session handling. Session token is generated and stored server-side on successful login. Revocation paths: explicit logout, admin ban, or natural expiry. Corresponds to endpoints POST /auth/login, POST /auth/logout, POST /auth/password/forgot, POST /auth/password/reset.

**Related:** ARCH-COMP-API, ARCH-COMP-DB

### ARCH-FLOW-UPLOAD · approved · source: architecture:critical_paths.photo_upload_processing

User uploads a JPG/PNG up to 5MB with a caption; the API validates and stores the original then enqueues a resize job, and the worker produces display/thumbnail versions asynchronously before marking the photo ready.

Flow: Photo upload and background processing. API validates file type, size (<=5MB) and caption length; stores the original in S3; creates a photo row in pending state; enqueues a resize job. Worker generates display and thumbnail versions with Pillow, uploads them, and marks the photo ready. Corresponds to endpoint POST /photos.

**Related:** ARCH-COMP-API, ARCH-COMP-QUEUE, ARCH-COMP-WORKER, ARCH-COMP-S3, ARCH-DATA-MODEL

### ARCH-FLOW-FEED · approved · source: architecture:critical_paths.home_feed_infinite_scroll

Home feed returns ready photos from followed users, newest first, cursor-paginated for infinite scroll, with like/comment counts and the viewer's liked state on each item.

Flow: Home feed with infinite scroll. Scrolling requests the next older page via cursor until the end of the feed. Corresponds to endpoint GET /feed.

**Related:** ARCH-COMP-API, ARCH-COMP-DB

### ARCH-FLOW-LIKE-COMMENT · approved · source: architecture:critical_paths.like_comment_notification

Liking (once, enforced by a unique constraint) or commenting on a photo records an in-app notification for the photo owner; no email is sent for these actions.

Flow: Like, comment and in-app notification. Duplicate likes are prevented at the database level. Corresponds to endpoints POST/DELETE /photos/{id}/likes, GET/POST /photos/{id}/comments, DELETE /comments/{id}, GET /notifications.

**Related:** ARCH-COMP-API, ARCH-COMP-DB

### ARCH-FLOW-REPORT-MODERATION · approved · source: architecture:critical_paths.report_admin_moderation

Users report photos or comments (duplicates rejected); admins review the report queue and can remove content from all public views or ban a user, which ends the user's sessions and hides their profile and photos.

Flow: Report and admin moderation. Corresponds to endpoints POST /reports, GET /admin/moderation/queue, POST /admin/moderation/{target_type}/{target_id}/remove, POST /admin/users/{id}/ban.

**Related:** ARCH-COMP-API, ARCH-COMP-DB

### ARCH-DATA-MODEL · approved · source: architecture:entities

Relational data model spans nine entities covering identity, sessions, social graph, content, engagement, notifications and moderation.

Entities: users(id, email, username, display_name, password_hash, bio, avatar_s3_key, email_verified, age_confirmed, role, status, created_at, deleted_at); sessions(token, user_id, created_at, last_seen_at, expires_at, revoked_at); email_tokens(id, user_id, token_hash, purpose, expires_at, used_at); follows(follower_id, followee_id, created_at); photos(id, owner_id, caption, original_s3_key, display_s3_key, thumbnail_s3_key, status, removed_at, created_at); likes(user_id, photo_id, created_at); comments(id, photo_id, author_id, body, removed_at, created_at); notifications(id, recipient_id, actor_id, type, photo_id, read_at, created_at); reports(id, reporter_id, target_type, target_id, reason, status, created_at).

**Related:** ARCH-COMP-DB

### ARCH-API-ENDPOINTS · approved · source: architecture:endpoints

Full REST surface of 27 endpoints spanning auth/sessions, profile/account management, follows, photos, feed/explore/search, likes/comments, notifications, reports and admin moderation.

Auth/session: POST /auth/signup; GET /auth/verify; POST /auth/verify/resend; POST /auth/login (generic failure error, explicit ban message for banned accounts); POST /auth/logout; POST /auth/password/forgot; POST /auth/password/reset (revokes existing sessions).
Account/profile: GET /me; PATCH /me/profile; PUT /me/avatar; DELETE /me (deletes/anonymises account, photos, personal data, revokes sessions); GET /users/{username} (hidden if banned or deleted); GET /users/{username}/photos.
Follows: POST /users/{username}/follow (no-op on self); DELETE /users/{username}/follow.
Photos: POST /photos; GET /photos/{id}; DELETE /photos/{id} (owner only).
Feed/discovery: GET /feed (empty-state when none); GET /explore (excludes removed or banned-owner photos); GET /search/users.
Engagement: POST/DELETE /photos/{id}/likes (duplicate like is a no-op); GET/POST /photos/{id}/comments; DELETE /comments/{id} (own comment, or any comment on own photo).
Notifications: GET /notifications (opening marks read).
Moderation: POST /reports (duplicate rejected); GET /admin/moderation/queue (admin only); POST /admin/moderation/{target_type}/{target_id}/remove (admin only); POST /admin/users/{id}/ban (admin only).

**Related:** ARCH-COMP-API, ARCH-FLOW-SIGNUP, ARCH-FLOW-LOGIN, ARCH-FLOW-UPLOAD, ARCH-FLOW-FEED, ARCH-FLOW-LIKE-COMMENT, ARCH-FLOW-REPORT-MODERATION

### ARCH-DEPLOYMENT-TOPOLOGY · approved · source: architecture:deployment_nodes

Seven-node AWS-centric deployment: static-hosted SPA, containerized API and worker, managed Postgres and Redis, S3/CloudFront, and SendGrid SaaS.

Nodes: web-spa -- React 19 static SPA on S3 + CloudFront static hosting; api-service -- FastAPI 0.115 (Uvicorn) in a Python 3.12 container on AWS (ECS/Fargate or EC2); image-worker -- Redis-queue worker with Pillow, Python 3.12 container on AWS; postgres -- PostgreSQL 16 on Amazon RDS (or container for dev); redis -- Redis 7 queue, redis:7-alpine container (or ElastiCache); s3-cdn -- Amazon S3 + CloudFront, AWS managed; sendgrid -- SendGrid transactional email, SaaS.

**Related:** ARCH-COMP-SPA, ARCH-COMP-API, ARCH-COMP-WORKER, ARCH-COMP-DB, ARCH-COMP-QUEUE, ARCH-COMP-S3, ARCH-COMP-EMAIL

### ARCH-TECH-FRONTEND · approved · source: architecture:technology_decisions.frontend

React 19 chosen over Vue/Svelte for the frontend.

Approved stack. Rationale given: delivers the responsive, image-heavy SPA with infinite-scroll feed, live-updating like/comment counts, and in-app notifications without page reloads; stores the opaque session token to send as Authorization: Bearer. Alternatives considered: Vue, Svelte.

**Related:** ARCH-COMP-SPA

### ARCH-TECH-BACKEND · approved · source: architecture:technology_decisions.backend

FastAPI 0.115 chosen over Django REST Framework/Flask for the backend.

Approved stack. Rationale given: lean async JSON framework for auth, uploads, follows, likes, comments, notifications and moderation; pairs naturally with Pillow for server-side resizing and with a Redis queue worker. Alternatives considered: Django REST Framework, Flask.

**Related:** ARCH-COMP-API, ARCH-COMP-WORKER

### ARCH-TECH-DATABASE · approved · source: architecture:technology_decisions.database

PostgreSQL 16 chosen over MySQL/SQLite for the database.

Approved stack. Rationale given: models relational data cleanly, enforces one-like-per-user and unique email/username at the database level, and powers feed, grids and username/name search for a few thousand users without a separate search engine. Alternatives considered: MySQL, SQLite.

**Related:** ARCH-COMP-DB

### ARCH-TECH-CLOUD · approved · source: architecture:technology_decisions.cloud

AWS chosen over Google Cloud/Azure as the cloud provider.

Approved stack. Rationale given: S3 plus CloudFront store and serve uploaded photos publicly worldwide, with RDS for PostgreSQL and container hosting for the API and worker under one account and bill. Alternatives considered: Google Cloud, Azure.

**Related:** ARCH-COMP-S3, ARCH-DEPLOYMENT-TOPOLOGY
<!-- sdlc:auto:end narrative -->

<!-- sdlc:auto:start building-blocks -->
## Building Block View

| ID | Name | Technology | Responsibility | Depends on |
|---|---|---|---|---|
| spa | Web SPA | React 19 | Responsive mobile-friendly UI for signup/login, profiles, upload, feed with infinite scroll, likes/comments, search/explore, notifications and admin moderation. Stores the session token and sends it as Authorization: Bearer on every API call. | api |
| api | Backend API | FastAPI 0.115 | JSON REST API for auth/sessions, profiles, photo upload intake, follows, feed, likes, comments, search, explore, notifications, reports and admin moderation; validates files and enqueues image processing jobs; enforces ownership and admin authorization. | db, queue, s3, email |
| worker | Image Processing Worker | FastAPI 0.115 (Python worker process with Pillow) | Background worker that consumes resize jobs from the queue, uses Pillow to produce display and thumbnail versions of each uploaded photo, uploads them to S3 and marks the photo ready. | db, queue, s3 |
| db | PostgreSQL Database | PostgreSQL 16 | System of record for users, sessions, follows, photos and their S3 keys, likes, comments, notifications, reports and bans; enforces uniqueness (one like per user, unique email/username) and relationships; powers username/name search. | — |
| queue | Job Queue | Redis 7 (redis:7-alpine) | Redis-backed background job queue carrying image-resize tasks so the upload request returns immediately. | — |
| s3 | Photo Object Storage + CDN | Amazon S3 + CloudFront | Durable storage for original, display and thumbnail image versions plus avatars, served publicly worldwide via CDN. | — |
| email | Transactional Email | SendGrid | Sends account-verification and password-reset emails only; not used for activity alerts. | — |

```mermaid
graph TD
  c_spa["Web SPA"]
  c_api["Backend API"]
  c_worker["Image Processing Worker"]
  c_db["PostgreSQL Database"]
  c_queue["Job Queue"]
  c_s3["Photo Object Storage + CDN"]
  c_email["Transactional Email"]
  c_spa --> c_api
  c_api --> c_db
  c_api --> c_queue
  c_api --> c_s3
  c_api --> c_email
  c_worker --> c_db
  c_worker --> c_queue
  c_worker --> c_s3
```
<!-- sdlc:auto:end building-blocks -->

<!-- sdlc:auto:start runtime -->
## Runtime View

### Signup and email verification

Visitor registers with unique email, password, unique username and 13+ attestation. Password is bcrypt-hashed, a single-use expiring verification token is created and a verification email is sent via SendGrid.

- **Components:** spa, api, db, email
- **Modules:** auth.router, auth.service, auth.hashing, email.sender
- **Key functions:** signup(email, username, password, age_confirmed), hash_password(password), create_verification_token(user_id), send_verification_email(email, token), verify_email(token)

```mermaid
sequenceDiagram
  participant U as SPA
  participant A as API
  participant D as PostgreSQL
  participant E as SendGrid
  U->>A: POST /auth/signup
  A->>D: check email and username unique
  A->>A: reject if age not confirmed
  A->>D: insert user with password hash
  A->>D: insert verification token
  A->>E: send verification email
  A-->>U: 201 account created
  U->>A: GET /auth/verify?token=...
  A->>D: validate token not expired or used
  A->>D: mark email verified and consume token
  A-->>U: 200 verified
```

### Login and session handling

Registered user logs in; on success an opaque session token is generated and stored server-side and returned in the body. The SPA sends it as Authorization: Bearer. Logout, ban or expiry revoke the session.

- **Components:** spa, api, db
- **Modules:** auth.router, session.service
- **Key functions:** login(email, password), verify_password(password, hash), create_session(user_id), get_session(token), revoke_session(token)

```mermaid
sequenceDiagram
  participant U as SPA
  participant A as API
  participant D as PostgreSQL
  U->>A: POST /auth/login
  A->>D: load user by email
  A->>A: verify password hash
  A->>A: reject banned or unverified with generic error
  A->>D: insert session with opaque token and expiry
  A-->>U: 200 token in body
  U->>A: GET /feed with Authorization Bearer token
  A->>D: load session and check not expired or revoked
  A-->>U: 200 protected data
```

### Photo upload and background processing

User uploads a JPG/PNG up to 5MB with a caption. API validates type, size and caption length, stores the original in S3, creates a photo row in pending state and enqueues a resize job. The worker generates display and thumbnail versions with Pillow, uploads them and marks the photo ready.

- **Components:** spa, api, queue, worker, s3, db
- **Modules:** photos.router, photos.service, storage.s3, worker.resize
- **Key functions:** upload_photo(file, caption, user_id), validate_image(file), put_object(bucket, key, bytes), enqueue_resize(photo_id), process_resize(photo_id), make_display_and_thumbnail(image)

```mermaid
sequenceDiagram
  participant U as SPA
  participant A as API
  participant S as S3
  participant Q as Redis Queue
  participant W as Worker
  participant D as PostgreSQL
  U->>A: POST /photos multipart file and caption
  A->>A: validate type size and caption length
  A->>S: put original object
  A->>D: insert photo status pending
  A->>Q: enqueue resize job
  A-->>U: 202 upload accepted
  Q->>W: deliver resize job
  W->>S: get original
  W->>W: build display and thumbnail with Pillow
  W->>S: put display and thumbnail objects
  W->>D: update photo keys and status ready
```

### Home feed with infinite scroll

Returns ready photos from users the viewer follows, newest first, paginated by cursor. Each item carries caption, like count, comment count and the viewer's liked state. Scrolling requests the next older page until the end.

- **Components:** spa, api, db
- **Modules:** feed.router, feed.service
- **Key functions:** get_feed(user_id, cursor, limit), count_likes(photo_id), count_comments(photo_id)

```mermaid
sequenceDiagram
  participant U as SPA
  participant A as API
  participant D as PostgreSQL
  U->>A: GET /feed?cursor=...&limit=20
  A->>D: select ready photos from followed users before cursor newest first
  A->>D: aggregate like and comment counts and viewer liked state
  A-->>U: 200 page of items and next cursor
  U->>A: GET /feed next cursor on scroll end
  A-->>U: 200 older items or end-of-feed when none
```

### Like, comment and in-app notification

User likes (once, enforced by unique constraint) or comments on a photo; the action records an in-app notification for the photo owner. No activity email is sent.

- **Components:** spa, api, db
- **Modules:** likes.router, comments.router, notifications.service
- **Key functions:** like_photo(user_id, photo_id), unlike_photo(user_id, photo_id), add_comment(user_id, photo_id, text), create_notification(recipient_id, actor_id, type, target_id)

```mermaid
sequenceDiagram
  participant U as SPA
  participant A as API
  participant D as PostgreSQL
  U->>A: POST /photos/{id}/likes
  A->>D: insert like unique on user and photo
  A->>D: insert notification for photo owner
  A-->>U: 200 new like count
  U->>A: POST /photos/{id}/comments
  A->>A: validate length and non-empty
  A->>D: insert comment
  A->>D: insert notification for photo owner
  A-->>U: 201 comment
```

### Report and admin moderation

A user reports a photo or comment (duplicate reports are rejected). An admin reviews the queue, removes content from all public views or bans a user, which ends the banned user's sessions and hides their profile and photos.

- **Components:** spa, api, db
- **Modules:** reports.router, admin.router, moderation.service
- **Key functions:** submit_report(user_id, target_type, target_id, reason), list_queue(), remove_content(target_type, target_id), ban_user(user_id), revoke_all_sessions(user_id)

```mermaid
sequenceDiagram
  participant U as SPA
  participant A as API
  participant D as PostgreSQL
  U->>A: POST /reports target and reason
  A->>D: reject if same user already reported item
  A->>D: insert report open
  A-->>U: 201 reported
  Note over A: admin only endpoints check role
  A->>D: list open reports
  A->>D: set content removed and resolve reports
  A->>D: set user banned and delete sessions
```
<!-- sdlc:auto:end runtime -->

<!-- sdlc:auto:start deployment-view -->
## Deployment View

| Name | Service | Runtime | Scaling | Environment |
|---|---|---|---|---|
| web-spa | React 19 static SPA | Static site hosting (S3 + CloudFront) | CDN edge cache | dev |
| api-service | FastAPI 0.115 (Uvicorn) | Python 3.12 container on AWS (ECS/Fargate or EC2) | 1 container for dev, horizontal later | dev |
| image-worker | Redis-queue worker with Pillow | Python 3.12 container on AWS | 1 worker for dev | dev |
| postgres | PostgreSQL 16 | Amazon RDS for PostgreSQL 16 (or container for dev) | single instance | dev |
| redis | Redis 7 queue | redis:7-alpine container (or ElastiCache) | single node | dev |
| s3-cdn | Amazon S3 + CloudFront | AWS managed | managed | dev |
| sendgrid | SendGrid transactional email | SaaS | managed | dev |

| Source | Target | Protocol |
|---|---|---|
| web-spa | api-service | HTTPS (Authorization: Bearer) |
| web-spa | s3-cdn | HTTPS (image GET via CDN) |
| api-service | postgres | TCP/TLS 5432 |
| api-service | redis | TCP (REDIS_URL) |
| api-service | s3-cdn | HTTPS (S3 API) |
| api-service | sendgrid | HTTPS (API) |
| image-worker | redis | TCP (REDIS_URL) |
| image-worker | postgres | TCP/TLS 5432 |
| image-worker | s3-cdn | HTTPS (S3 API) |

```mermaid
graph LR
  n_web_spa["web-spa<br/>React 19 static SPA"]
  n_api_service["api-service<br/>FastAPI 0.115 (Uvicorn)"]
  n_image_worker["image-worker<br/>Redis-queue worker with Pillow"]
  n_postgres["postgres<br/>PostgreSQL 16"]
  n_redis["redis<br/>Redis 7 queue"]
  n_s3_cdn["s3-cdn<br/>Amazon S3 + CloudFront"]
  n_sendgrid["sendgrid<br/>SendGrid transactional email"]
  n_web_spa -->|"HTTPS (Authorization: Bearer)"| n_api_service
  n_web_spa -->|"HTTPS (image GET via CDN)"| n_s3_cdn
  n_api_service -->|"TCP/TLS 5432"| n_postgres
  n_api_service -->|"TCP (REDIS_URL)"| n_redis
  n_api_service -->|"HTTPS (S3 API)"| n_s3_cdn
  n_api_service -->|"HTTPS (API)"| n_sendgrid
  n_image_worker -->|"TCP (REDIS_URL)"| n_redis
  n_image_worker -->|"TCP/TLS 5432"| n_postgres
  n_image_worker -->|"HTTPS (S3 API)"| n_s3_cdn
```
<!-- sdlc:auto:end deployment-view -->

<!-- sdlc:auto:start decisions -->
## Architecture Decisions

| Layer | Choice | ADR |
|---|---|---|
| Frontend | React 19 | [ADR-0001](adr/frontend.md) |
| Backend | FastAPI 0.115 | [ADR-0002](adr/backend.md) |
| Database | PostgreSQL 16 | [ADR-0003](adr/database.md) |
| Cloud | AWS | [ADR-0004](adr/cloud.md) |
<!-- sdlc:auto:end decisions -->

<!-- sdlc:auto:start links -->
## Related Documents

- [Data Model](data-model.md)
- [API Specification](api/openapi.yaml)
- [Architecture Decision Records](adr/README.md)
<!-- sdlc:auto:end links -->
