# Product Requirements

> Maintained by QuorQ AI SDLC. Text between `sdlc:auto` markers is regenerated; anything outside them is yours and is kept.

<!-- sdlc:auto:start narrative -->
## Summary

### REQ-STACK · approved · source: requirements:technology-stack

Product owner approved an exact technology stack: FastAPI backend, AWS cloud, PostgreSQL 16 database, React 19 frontend. Teams must design against these exactly, no substitutions.

Requirements version 2, status approved.
- Backend: FastAPI 0.115 -- handles signup/login, uploads, follows, likes, comments, notifications, moderation queue endpoints; pairs with Pillow for server-side resize/thumbnail generation; keeps one small, fast-to-ship Python codebase.
- Cloud: AWS -- hosts the app and provides S3 object storage plus a CDN for serving user-uploaded photos publicly worldwide under one account/bill; widely supported for first-launch hosting help.
- Database: PostgreSQL 16 -- models relational data (users follow users, photos have likes/comments, reports point at content), enforces constraints like one-like-per-user at the DB level; expected to comfortably power feed, profile grids, and username/name search at hundreds to a few thousand users without a separate search engine.
- Frontend: React 19 -- supports a responsive, mobile-friendly, image-heavy SPA with infinite-scroll feed, live-updating like/comment counts, and in-app notifications without page reloads; largest developer pool for shipping a tight-scope first version.

**Related:** REQ-SERVICES, REQ-SCOPE

### REQ-SERVICES · approved · source: requirements:services

Three runtime services approved: Amazon S3 for photo storage, SendGrid for transactional email, and a Redis-backed queue for background image processing.

- File storage: Amazon S3 (SaaS). Env vars: AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_REGION, S3_BUCKET. Stores uploaded JPG/PNG photos (up to 5MB) plus generated display and thumbnail versions, served publicly.
- Email: SendGrid (SaaS). Env var: SENDGRID_API_KEY. Used only for transactional email: account verification and password reset; avoids running a mail server and improves deliverability.
- Queue: Redis (container redis:7-alpine), used as a job queue. Runs resize/compression of uploads into display and thumbnail versions in the background so uploads feel instant.
Full API key list confirmed for the app: AWS_ACCESS_KEY_ID, AWS_REGION, AWS_SECRET_ACCESS_KEY, REDIS_URL, S3_BUCKET, SENDGRID_API_KEY. All values are to be set via environment/secrets store, not hard-coded.

**Related:** REQ-STACK

### REQ-SCOPE · approved · source: requirements:scope

Delivery scope is 'lightweight' (requirements v2, approved). In-scope capabilities cover core account, profile, photo, follow, feed, like and comment functionality; several commonly-expected features are explicitly excluded from this build.

In scope capabilities: email/password signup, login, logout (no social login); public profile with avatar, bio, photo grid; photo upload with caption (JPG/PNG, max 5MB); server-side resize into display and thumbnail versions; delete own photos; follow/unfollow other users; home feed of followed users, newest first, with infinite scroll; like a photo (once per user); flat text comments on photos; Amazon S3 for photo storage; plain-text captions and comments with a length limit.
Out of scope -- not to be designed or built: automated image/text content screening (AI moderation); algorithmic suggested-users / 'people you may know' recommendations; native iOS/Android mobile apps; direct messaging / private chat between users.

**Related:** REQ-STACK, REQ-SERVICES

### FR-AUTH · approved · source: requirements:capabilities-in-scope

Users can sign up, log in, and log out using email and password only; no social login is supported.

Capability: 'Email and password signup, login and logout' and 'Email and password sign-in (no social login)'. Scope explicitly excludes social-login flows.

**Related:** REQ-SCOPE

### FR-PROFILE · approved · source: requirements:capabilities-in-scope

Each user has a public profile showing avatar, bio, and a grid of their photos.

Capability: 'Public profile with avatar, bio and photo grid'.

**Related:** REQ-SCOPE

### FR-PHOTO · approved · source: requirements:capabilities-in-scope

Users can upload a JPG or PNG photo up to 5MB with a plain-text caption (length-limited), stored in Amazon S3; the server generates display and thumbnail versions; users can delete their own photos.

Capabilities: 'Photo upload with caption (JPG/PNG, max 5MB)'; 'Server-side resize into display and thumbnail versions'; 'Delete own photos'; 'Amazon S3 for photo storage'; 'Plain-text captions and comments with a length limit' (caption portion). Resize/thumbnail generation runs via the Redis-backed queue (see REQ-SERVICES) so uploads are non-blocking.

**Related:** REQ-SCOPE, REQ-SERVICES

### FR-FOLLOW · approved · source: requirements:capabilities-in-scope

Users can follow and unfollow other users.

Capability: 'Follow and unfollow other users'.

**Related:** REQ-SCOPE

### FR-FEED · approved · source: requirements:capabilities-in-scope

The home feed shows photos from followed users, newest first, loaded via infinite scroll. Explicitly excludes algorithmic suggested-users recommendations.

Capability: 'Home feed of followed users, newest first, with infinite scroll'. Out-of-scope note: algorithmic 'people you may know' suggestions are not part of this feature.

**Related:** REQ-SCOPE

### FR-ENGAGE · approved · source: requirements:capabilities-in-scope

Users can like a photo (once per user, enforced at the database level) and leave flat, plain-text comments with a length limit.

Capabilities: 'Like a photo (once per user)'; 'Flat text comments on photos'; 'Plain-text captions and comments with a length limit' (comment portion). One-like-per-user is called out in the technology stack rationale as a PostgreSQL-enforced constraint.

**Related:** REQ-SCOPE

### NFR-SCALE · approved · source: requirements:technology-stack

The system is expected to comfortably serve hundreds to a few thousand users, with the feed, profile grids, and username/name search running on PostgreSQL alone -- no separate search engine.

Stated as rationale for the PostgreSQL 16 choice: 'At hundreds to a few thousand users it will comfortably power the feed, profile grids, and username/name search without any extra search engine.' This sets an implicit scale ceiling for the lightweight delivery scope; revisit the database choice if usage is expected to exceed this range.

**Related:** REQ-STACK

### NFR-PERF-ASYNC · approved · source: requirements:services

Photo resizing/compression must not block the upload request; it runs asynchronously via a Redis-backed queue so uploads feel instant even on mobile.

Rationale given for the Redis queue service: 'Resizing and compressing a 5MB upload into display and thumbnail versions shouldn't block the user's upload request; a Redis-backed job queue does that work in the background so uploads feel instant even on mobile.'

**Related:** REQ-SERVICES, FR-PHOTO

### NFR-DELIVERY · approved · source: requirements:technology-stack

Uploaded photos must be durably stored and served quickly to a worldwide audience.

Rationale given for choosing AWS: 'You're storing user-uploaded photos in cloud object storage and serving them publicly worldwide; AWS gives you S3 for that storage plus a CDN to deliver images fast.' Durability and global delivery are treated as requirements of the storage/CDN layer, not optional.

**Related:** REQ-STACK, REQ-SERVICES

### NFR-USABILITY · approved · source: requirements:technology-stack

The UI must be responsive, mobile-friendly, and support interactions (infinite-scroll feed, live-updating like/comment counts, in-app notifications) without full page reloads.

Rationale given for choosing React 19: 'Your product is a responsive, mobile-friendly photo app with infinite-scroll feeds, live-updating like/comment counts, and in-app notifications -- all interactions that happen without a page reload.'

**Related:** REQ-STACK, FR-FEED, FR-ENGAGE

### NFR-EMAIL-RELIABILITY · approved · source: requirements:services

Transactional email (verification, password reset) must be delivered reliably and avoid spam filtering.

Rationale given for choosing SendGrid: 'SendGrid delivers these reliably from day one without you running a mail server, and keeps those messages out of spam folders.' Limited to account verification and password reset; no other email use is in scope.

**Related:** REQ-SERVICES, FR-AUTH
<!-- sdlc:auto:end narrative -->

<!-- sdlc:auto:start summary -->
**Requirements version:** v3  
**Delivery scope:** lightweight  
**Approved:** 2026-12-11

**Capabilities in scope:** Email and password signup, login and logout, Public profile with avatar, bio and photo grid, Photo upload with caption (JPG/PNG, max 5MB), Server-side resize into display and thumbnail versions, Delete own photos, Follow and unfollow other users, Home feed of followed users, newest first, with infinite scroll, Like a photo (once per user), Flat text comments on photos, Amazon S3 for photo storage, Email and password sign-in (no social login), Plain-text captions and comments with a length limit

**Approved technology stack:**

| Layer | Choice | Rationale |
|---|---|---|
| backend | FastAPI | The backend's job here is straightforward: handle signup/login, uploads, follows, likes, comments, notifications and the moderation queue. FastAPI is a lean Python framework that's quick to build these JSON endpoints and pairs naturally with Python's mature image-processing libraries (Pillow) for the server-side resize/thumbnail step you need. That keeps your one codebase small and fast to ship. |
| cloud | AWS | You're storing user-uploaded photos in cloud object storage and serving them publicly worldwide; AWS gives you S3 for that storage plus a CDN to deliver images fast, alongside everything needed to run the app, under one account and one bill. It's the most widely supported option, so hosting help and documentation are easy to find for a first launch. |
| database | PostgreSQL | Everything in this app is related records -- users follow users, photos have likes and comments, reports point at content. PostgreSQL models these relationships cleanly and enforces rules you rely on, like one-like-per-user, at the database level. At hundreds to a few thousand users it will comfortably power the feed, profile grids, and username/name search without any extra search engine. |
| frontend | React | Your product is a responsive, mobile-friendly photo app with infinite-scroll feeds, live-updating like/comment counts, and in-app notifications -- all interactions that happen without a page reload. React handles this kind of interactive, image-heavy single-page experience well and has the largest pool of developers, which matters for shipping a solid first version on a tight scope. |
<!-- sdlc:auto:end summary -->

<!-- sdlc:auto:start epics -->
## EPIC-001: Account registration and authentication

Open public signup, login and logout using email and password, with session security the user can verify, and signup-time age attestation and privacy acceptance.

Assumptions: The product is free to use with no payments, billing, or paid tiers. Authentication is email + password only; no social login/SSO. Minimum registration age is 13+, self-attested at signup. Transactional email (verification/password reset) is sent via an email provider that requires credentials; email is not used for activity alerts.

### US-001: Sign up with email and password

**Priority:** critical

> As a visitor, I want to create an account using my email address and a password, so that I can start sharing and viewing photos.

| ID | Given | When | Then |
|---|---|---|---|
| AC-001 | I am on the signup page and provide a unique, valid email, a password that meets the stated strength rules, a unique username and confirm I am at least 13 years old | I submit the signup form | my account is created, my password is stored only as a hash (never in plain text), and I am sent a verification email |
| AC-002 | I enter an email that already has an account | I submit the signup form | signup is rejected and I am told the email is already registered |
| AC-003 | I do not confirm that I am at least 13 years old | I submit the signup form | signup is rejected and I am told the minimum age is 13 |

### US-002: Verify email address

**Priority:** high

> As a newly registered user, I want to confirm my email address via a link, so that the platform can trust my account identity.

| ID | Given | When | Then |
|---|---|---|---|
| AC-004 | I received a verification email after signing up | I open the verification link while it is still valid | my email is marked verified and I can use the account normally |
| AC-005 | my verification link has expired or was already used | I open it | I am told the link is no longer valid and offered a way to request a new one |

### US-003: Log in and log out

**Priority:** critical

> As a registered user, I want to log in with my email and password and log out when finished, so that I can access my account securely and end my session.

| ID | Given | When | Then |
|---|---|---|---|
| AC-006 | I am a registered user with correct credentials | I submit the login form | I am authenticated and taken to my home feed |
| AC-007 | I enter an incorrect email or password | I submit the login form | login is rejected with a generic error that does not reveal which field was wrong |
| AC-008 | I am logged in | I choose to log out | my session is ended and protected pages can no longer be accessed without logging in again |

### US-004: Reset a forgotten password

**Priority:** high

> As a registered user, I want to reset my password via an emailed link, so that I can regain access if I forget it.

| ID | Given | When | Then |
|---|---|---|---|
| AC-009 | I request a password reset for a registered email | I submit the request | a reset link is emailed to that address and any existing sessions remain governed by the reset once completed |
| AC-010 | I open a valid reset link and enter a new password placeholder value such as <new-password> | I submit the new password | my stored password hash is updated and I can log in with the new password |
| AC-011 | my reset link has expired or been used | I open it | I am told the link is no longer valid and offered a way to request a new one |

### US-005: Session security the user can verify

**Priority:** high

> As a registered user, I want my sessions to expire and to end when I log out or my account is deactivated, so that my account cannot be accessed indefinitely by others.

| ID | Given | When | Then |
|---|---|---|---|
| AC-012 | I have an active session | the session's inactivity or absolute lifetime is exceeded | the session expires and I must log in again to access protected pages |
| AC-013 | I have an active session | I log out or an admin deactivates/bans my account | that session can no longer access protected pages or the API |

### US-006: Delete my account and data

**Priority:** medium

> As a registered user, I want to delete my account and associated personal data, so that I can exercise control over my data in line with GDPR-style handling.

| ID | Given | When | Then |
|---|---|---|---|
| AC-014 | I am logged in and on my account settings | I confirm account deletion | my account, profile, photos and personal data are removed or anonymised, my sessions end, and my username/profile is no longer publicly discoverable |
| AC-015 | a privacy policy and minimum-age notice are published | I view the signup or settings pages | I can read the basic privacy policy covering GDPR-style data handling |

### US-023: Fix input focus loss on sign-in and create-account forms

**Priority:** critical

> As a visitor, I want to type continuously in the Username, Email and Password fields on the sign-in and create-account tabs, so that I can complete signup or login without each keystroke losing focus.

| ID | Given | When | Then |
|---|---|---|---|
| AC-054 | the /auth page is open on the Sign in tab | I type "grainline_user" into the Username field without clicking between characters | the field shows the full text "grainline_user" and keeps keyboard focus throughout |
| AC-055 | the /auth page is open on the Create account tab | I type "user@example.com" into the Email address field without clicking between characters | the field shows the full text "user@example.com" and keeps keyboard focus throughout |
| AC-056 | either the Sign in or Create account tab is open | I type "Password123" into the Password field without clicking between characters | the field shows the full text "Password123" and keeps keyboard focus throughout |
| AC-057 | the auth form component tree | the code is reviewed | no input or form sub-component is defined inside another component's render function, and no element relevant to focus is keyed with a value that changes on every render |

### US-024: Fix input focus loss on the password reset form

**Priority:** high

> As a registered user, I want to type continuously into the new-password field when resetting my password, so that I can set a new password without losing focus after each character.

| ID | Given | When | Then |
|---|---|---|---|
| AC-058 | I have opened a valid password reset link and the reset form is displayed | I type a new password such as <new-password> without clicking between characters | the field shows every typed character and keeps keyboard focus throughout |
| AC-059 | the password reset form component tree | the code is reviewed | no input or form sub-component is defined inside another component's render function, and no element relevant to focus is keyed with a value that changes on every render |

### US-026: Automated typing regression test for the auth page

**Priority:** high

> As a qa engineer, I want an automated test that types continuously into the auth page fields on both tabs, so that a future regression causing field focus loss is caught before release.

| ID | Given | When | Then |
|---|---|---|---|
| AC-062 | the Sign in tab is open on /auth | the test types "grainline_user" into Username, "user@example.com" into Email address and "Password123" into Password | each field retains every typed character and never loses focus during the sequence |
| AC-063 | the Create account tab is open on /auth | the test types "grainline_user" into Username, "user@example.com" into Email address and "Password123" into Password | each field retains every typed character and never loses focus during the sequence |
| AC-064 | the typing test suite | it is run in CI | it fails if any of the three fields on either tab drops focus or loses characters during continuous typing |

### US-027: Update primary button colour on the auth page

**Priority:** low

> As a visitor, I want the Sign in and Create account primary buttons to use the new blue colour scheme with a darker hover state, so that the auth page reflects the updated brand colours instead of the old black buttons.

| ID | Given | When | Then |
|---|---|---|---|
| AC-065 | the /auth page is open on the Sign in tab | the page renders | the Sign in button background colour is #2563EB instead of black |
| AC-066 | the /auth page is open on the Create account tab | the page renders | the Create account button background colour is #2563EB instead of black |
| AC-067 | the Sign in or Create account button is rendered | the pointer is over the button | the button background colour changes to #1D4ED8 and reverts to #2563EB when the pointer leaves |

## EPIC-002: Public user profiles

Publicly discoverable profiles showing an avatar, bio and a grid of the user's photos, which users can edit for their own account.

### US-007: View a public profile

**Priority:** high

> As a any visitor or user, I want to view a user's public profile with their avatar, bio and photo grid, so that I can see who they are and what they share.

| ID | Given | When | Then |
|---|---|---|---|
| AC-016 | a user has a public profile | I open their profile page | I see their username, avatar, bio, follower/following counts and a grid of their photo thumbnails newest first |
| AC-017 | a user has not uploaded any photos | I open their profile | I see their avatar and bio with an empty-state message in place of the photo grid |

### US-008: Edit my profile

**Priority:** medium

> As a registered user, I want to set my avatar and bio, so that I can present myself to others.

| ID | Given | When | Then |
|---|---|---|---|
| AC-018 | I am logged in and editing my profile | I upload a JPG or PNG avatar within the size limit and save a bio within the length limit | my updated avatar and bio are shown on my profile |
| AC-019 | I enter a bio longer than the allowed length | I try to save | the save is rejected and I am told the maximum length |

### US-025: Fix input focus loss on the edit-profile bio field

**Priority:** high

> As a registered user, I want to type continuously into the bio field when editing my profile, so that I can write my bio without it losing focus after each character.

| ID | Given | When | Then |
|---|---|---|---|
| AC-060 | I am logged in and the edit-profile form is open | I type a multi-word bio without clicking between characters | the bio field shows every typed character and keeps keyboard focus throughout |
| AC-061 | the edit-profile form component tree | the code is reviewed | no input or form sub-component is defined inside another component's render function, and no element relevant to focus is keyed with a value that changes on every render |

## EPIC-003: Photo upload, processing and management

Users upload JPG/PNG photos up to 5MB with a plain-text caption; images are resized/compressed server-side into display and thumbnail versions and stored in Amazon S3. Users can delete their own photos. No in-app filters, cropping editor, or video.

Assumptions: Photos are stored in Amazon S3, which requires storage credentials. Captions are plain text with a length limit.

### US-009: Upload a photo with a caption

**Priority:** critical

> As a registered user, I want to upload a JPG or PNG photo up to 5MB with a plain-text caption, so that I can share it on my profile and with followers.

| ID | Given | When | Then |
|---|---|---|---|
| AC-020 | I am logged in and select a JPG or PNG file of 5MB or less with a caption within the length limit | I submit the upload | the photo is stored, appears on my profile and in my followers' feeds, and the caption is shown as plain text |
| AC-021 | I select a file that is not JPG/PNG or is larger than 5MB | I submit the upload | the upload is rejected and I am told the allowed formats and size limit |
| AC-022 | I enter a caption longer than the allowed length | I submit the upload | the upload is rejected and I am told the maximum caption length |

### US-010: Server-side image processing into display and thumbnail versions

**Priority:** high

> As a user viewing photos, I want uploaded images to be resized and compressed into display and thumbnail versions, so that photos load quickly in feeds, grids and detail views.

| ID | Given | When | Then |
|---|---|---|---|
| AC-023 | a user uploads a valid photo | the upload is processed server-side | a display-sized version and a thumbnail version are generated and stored in Amazon S3 using configured storage credentials |
| AC-024 | processed versions exist | a profile grid or feed is displayed | thumbnails are used in grids and the display version is used in the photo detail view |

### US-011: Delete my own photo

**Priority:** high

> As a registered user, I want to delete a photo I uploaded, so that I can remove content I no longer want shared.

| ID | Given | When | Then |
|---|---|---|---|
| AC-025 | I am logged in and viewing a photo I own | I confirm deletion | the photo and its stored versions are removed and it no longer appears on my profile or in any feed |
| AC-026 | I am viewing a photo I do not own | I view the available actions | no delete action is offered for that photo |

## EPIC-004: Follow and unfollow users

Users can follow and unfollow other users, which determines whose photos appear in their home feed.

### US-012: Follow and unfollow a user

**Priority:** high

> As a registered user, I want to follow or unfollow another user, so that I control whose photos appear in my home feed.

| ID | Given | When | Then |
|---|---|---|---|
| AC-027 | I am logged in and viewing another user's profile that I do not follow | I choose to follow them | I now follow them, their follower count increases, and their new photos appear in my feed |
| AC-028 | I already follow a user | I choose to unfollow them | I no longer follow them, their follower count decreases, and their photos no longer appear in my feed |
| AC-029 | I am viewing my own profile | I view the available actions | no follow/unfollow action is offered for myself |

## EPIC-005: Home feed

A home feed of photos from users the viewer follows, newest first, with pagination/infinite scroll.

### US-013: View my home feed newest first

**Priority:** critical

> As a registered user, I want to see photos from users I follow in reverse-chronological order, so that I can keep up with the people I follow.

| ID | Given | When | Then |
|---|---|---|---|
| AC-030 | I follow one or more users who have posted photos | I open my home feed | I see their photos ordered newest first, each with its caption, like count and comment count |
| AC-031 | I follow no one, or those I follow have no photos | I open my home feed | I see an empty-state message prompting me to find and follow users |

### US-014: Load more feed items via infinite scroll

**Priority:** medium

> As a registered user, I want the feed to load additional photos as I scroll, so that I can browse without manual page navigation.

| ID | Given | When | Then |
|---|---|---|---|
| AC-032 | my feed has more photos than fit on the first page | I scroll to the end of the loaded photos | the next page of older photos loads and appends to the feed |
| AC-033 | I have reached the oldest photo in my feed | I scroll to the end | no further photos load and an end-of-feed indication is shown |

## EPIC-006: Likes and comments

Users can like a photo once each and leave flat (non-threaded) plain-text comments with a length limit.

### US-015: Like and unlike a photo once per user

**Priority:** high

> As a registered user, I want to like a photo and be able to remove my like, so that I can show appreciation, counted once per user.

| ID | Given | When | Then |
|---|---|---|---|
| AC-034 | I am logged in and have not liked a given photo | I like it | the like count increases by one and the photo is shown as liked by me |
| AC-035 | I have already liked a photo | I like it again | no additional like is recorded, so my like counts only once |
| AC-036 | I have liked a photo | I remove my like | the like count decreases by one and the photo is no longer shown as liked by me |

### US-016: Comment on a photo

**Priority:** high

> As a registered user, I want to leave a flat plain-text comment on a photo, so that I can respond to what others share.

| ID | Given | When | Then |
|---|---|---|---|
| AC-037 | I am logged in and enter a comment within the length limit | I submit it on a photo | the comment appears in a flat (non-threaded) list on that photo attributed to me |
| AC-038 | I enter a comment longer than the allowed length or an empty comment | I submit it | the comment is rejected and I am told the length rule |
| AC-039 | I am viewing a comment I made or a comment on a photo I own | I choose to delete it | the comment is removed from the list |

## EPIC-007: Discovery: search and explore

Users find others via a search box (by username/name) and an explore page showing recent or popular public photos. No algorithmic suggested-users recommendations.

### US-017: Search for users by username or name

**Priority:** high

> As a any visitor or user, I want to search for users by username or name, so that I can find specific people to view or follow.

| ID | Given | When | Then |
|---|---|---|---|
| AC-040 | I enter a search term matching one or more usernames or names | I submit the search | I see a list of matching public profiles I can open |
| AC-041 | I enter a term that matches no users | I submit the search | I see a no-results message |

### US-018: Browse the explore page

**Priority:** medium

> As a any visitor or user, I want to browse an explore page of recent or popular public photos, so that I can discover content without following anyone yet.

| ID | Given | When | Then |
|---|---|---|---|
| AC-042 | public photos exist on the platform | I open the explore page | I see a grid of recent or popular public photos that I can open to view in detail |
| AC-043 | a photo has been removed or its owner banned | the explore page is shown | that photo does not appear |

## EPIC-008: In-app notifications

Users receive in-app notifications for new followers, likes on their photos, and comments on their photos. Email is used only for verification/password reset, not for activity alerts.

### US-019: Receive in-app notifications for follows, likes and comments

**Priority:** medium

> As a registered user, I want in-app notifications when someone follows me, likes my photo, or comments on my photo, so that I stay aware of activity involving me.

| ID | Given | When | Then |
|---|---|---|---|
| AC-044 | another user follows me, likes one of my photos, or comments on one of my photos | the action occurs | an in-app notification is created for me describing the action and the user involved |
| AC-045 | I have unread notifications | I open my notifications | I see them newest first and they are marked as read |
| AC-046 | an activity notification is generated | the notification is delivered | it is delivered in-app only and no activity email is sent |

## EPIC-009: Content moderation and admin

Users can report photos and comments. Admins review a moderation queue and can remove content and ban users. Automated AI content screening is out of scope for this version.

### US-020: Report a photo or comment

**Priority:** high

> As a registered user, I want to report a photo or comment I find objectionable, so that admins can review and act on it.

| ID | Given | When | Then |
|---|---|---|---|
| AC-047 | I am logged in and viewing a photo or comment | I submit a report, optionally with a reason | the report is recorded and added to the admin moderation queue |
| AC-048 | I have already reported a specific photo or comment | I report the same item again | I am told it is already reported and no duplicate action is needed from me |

### US-021: Review the moderation queue and remove content

**Priority:** high

> As a admin, I want to review reported photos and comments and remove content, so that I can keep the platform safe.

| ID | Given | When | Then |
|---|---|---|---|
| AC-049 | I am signed in as an admin | I open the moderation queue | I see reported photos and comments with their reports and can open each item |
| AC-050 | I am reviewing a reported item | I remove it | the content no longer appears anywhere public and the related reports are resolved |
| AC-051 | I am a regular user | I attempt to access the moderation queue | access is denied |

### US-022: Ban a user

**Priority:** high

> As a admin, I want to ban a user, so that repeat or serious offenders can be removed from the platform.

| ID | Given | When | Then |
|---|---|---|---|
| AC-052 | I am signed in as an admin reviewing a user | I ban that user | their sessions end, they can no longer log in, and their profile and photos are no longer publicly discoverable |
| AC-053 | a user has been banned | they attempt to log in | login is refused with a message that the account is banned |
<!-- sdlc:auto:end epics -->
