# Product Requirements

> Maintained by QuorQ AI SDLC. Text between `sdlc:auto` markers is regenerated; anything outside them is yours and is kept.

<!-- sdlc:auto:start narrative -->
## Summary

### REQ-STACK · approved · source: requirements:technology_stack

Product owner approved an exact technology stack: FastAPI backend, AWS cloud, PostgreSQL 16 database, React 19 frontend. Design must use exactly these, no substitutions.

- Backend: FastAPI 0.115 -- lean Python framework for signup/login, uploads, follows, likes, comments, notifications and moderation-queue JSON endpoints; pairs with Pillow for server-side resize/thumbnail processing, keeping one small, fast-to-ship codebase.
- Cloud: AWS -- hosts public object storage (S3) plus CDN delivery for user photos worldwide, and runs the rest of the app under one account/bill; widely supported for a first launch.
- Database: PostgreSQL 16 -- models the app's relational data (users follow users, photos have likes/comments, reports point at content) and enforces rules like one-like-per-user at the DB level; comfortably powers feed/profile/search at hundreds-to-thousands of users scale without a separate search engine.
- Frontend: React 19 -- supports the responsive, image-heavy, interactive SPA experience (infinite scroll, live-updating like/comment counts, in-app notifications) without page reloads; largest developer pool for shipping a solid first version on tight scope.

### REQ-SERVICES · approved · source: requirements:services

Product owner approved exactly three runtime services: Amazon S3 for file storage, SendGrid for transactional email, and a Redis-backed queue for background image processing.

- File storage: Amazon S3 (saas). Env: AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_REGION, S3_BUCKET. Rationale: durable cloud object storage for uploaded JPG/PNG photos (<=5MB) plus their generated display and thumbnail versions, served publicly.
- Email: SendGrid (saas). Env: SENDGRID_API_KEY. Rationale: transactional email only, for account verification and password reset, reliably delivered from day one without running a mail server.
- Queue: Redis (container redis:7-alpine), used as a job queue. Env: REDIS_URL (implied by required API keys list). Rationale: offloads resize/compression of uploads into display and thumbnail versions to a background job so uploads feel instant.
Full required API key/env list: AWS_ACCESS_KEY_ID, AWS_REGION, AWS_SECRET_ACCESS_KEY, REDIS_URL, S3_BUCKET, SENDGRID_API_KEY.

### REQ-SCOPE · approved · source: requirements:scope

Delivery scope is lightweight, v1. In-scope capabilities cover core account, profile, photo, follow/feed, like/comment, search/explore, notification and moderation functionality; several features are explicitly excluded from this build.

In scope: email/password signup, login and logout; public profile with avatar, bio and photo grid; photo upload with caption (JPG/PNG, max 5MB); server-side resize into display and thumbnail versions; delete own photos; follow/unfollow; home feed of followed users, newest first, with infinite scroll; like a photo (once per user); flat text comments; Amazon S3 for photo storage; email/password sign-in only (no social login); plain-text captions and comments with a length limit.
Out of scope -- not to be designed or built: automated image/text content screening (AI moderation); algorithmic suggested-users / 'people you may know' recommendations; native iOS/Android mobile apps; direct messaging / private chat between users.

### REQ-FEAT-SIGNIN · approved · source: requirements:Sign-in & accounts

Covers account creation, email verification, login/logout, password reset, and account/data deletion.

- Sign up with email and password: unique email, password meeting strength rules, unique username, age-13+ confirmation required; rejected if email already registered or age not confirmed; verification email sent on success.
- Verify email address: user confirms via a valid link, marking email verified; expired or already-used links rejected with option to request a new one.
- Log in and log out: login with email/password lands on home feed; logout ends session so protected pages can't be accessed again without logging back in.
- Reset a forgotten password: request sends a reset link for a registered email; valid link lets user set a new password and then log in with it; expired/used links rejected with option to request another.
- Delete my account and data: logged-in user confirms deletion in settings to remove or anonymise account, profile, photos and personal data, end sessions, and stop public discoverability; signup and settings pages link to the basic privacy policy.

### REQ-FEAT-PROFILES · approved · source: requirements:Profiles

Covers viewing any public profile and editing one's own profile (avatar and bio).

- View a public profile: visitor or user sees username, avatar, bio, follower/following counts, and a newest-first grid of photo thumbnails; a profile with no photos shows avatar/bio plus an empty-state message instead of the grid.
- Edit my profile: logged-in user uploads a JPG/PNG avatar within the size limit and saves a bio within the length limit, both then shown on the profile; a bio over the limit is rejected with the maximum shown.

### REQ-FEAT-PHOTOS · approved · source: requirements:Photos

Covers uploading a captioned photo, server-side generation of display/thumbnail versions, and deleting one's own photo.

- Upload a photo with a caption: logged-in user uploads JPG/PNG <=5MB with a plain-text caption within the length limit; stored and appears on profile and in followers' feeds; wrong type/size files or over-length captions rejected with limits explained.
- Create display and thumbnail versions: each valid upload is processed server-side into a display-sized version and a thumbnail version, both stored in cloud photo storage; thumbnails used in grids/feeds, display version used in photo detail view.
- Delete my own photo: owner confirms deletion to remove the photo and its stored versions so it no longer appears on profile or any feed; no delete action offered on photos the user does not own.

**Related:** REQ-NFR-009

### REQ-FEAT-FOLLOW-FEED · approved · source: requirements:Follows & feed

Covers following/unfollowing users and viewing/scrolling the home feed.

- Follow and unfollow a user: logged-in user follows another to add their new photos to the home feed and increase that user's follower count, or unfollows to reverse this; no follow/unfollow action offered on the user's own profile.
- View my home feed newest first: logged-in user sees photos from followed users in reverse-chronological order, each with caption, like count and comment count; empty-state message shown and prompts finding/following users when following no one or they have no photos.
- Load more feed items on scroll: scrolling to the end of a feed with more items loads and appends the next page of older photos; at the oldest photo, no more loading occurs and an end-of-feed indication is shown.

### REQ-FEAT-LIKES-COMMENTS · approved · source: requirements:Likes & comments

Covers liking/unliking photos and leaving/deleting flat-list comments.

- Like and unlike a photo: logged-in user likes a photo to increase its like count by one and mark it liked by them, counted only once per user even if liked again; removing the like decreases the count by one and clears the liked state.
- Comment on a photo: logged-in user leaves a plain-text comment within the length limit, appearing in a flat non-threaded list attributed to them; empty or over-length comments rejected with the rule shown; a user can delete their own comments or comments on their own photos.

**Related:** REQ-NFR-006

### REQ-FEAT-SEARCH-EXPLORE · approved · source: requirements:Search & explore

Covers searching for users and browsing the explore page of public photos.

- Search for users: visitor or user enters a term matching usernames or names and sees a list of matching public profiles they can open; a term matching no users shows a no-results message.
- Browse the explore page: visitor or user opens an explore page showing a grid of recent or popular public photos they can open in detail; photos that have been removed or whose owner was banned do not appear.

### REQ-FEAT-NOTIFICATIONS · approved · source: requirements:Notifications

Covers in-app notifications for follows, likes and comments.

- Receive in-app notifications: user gets an in-app notification when someone follows them, likes one of their photos, or comments on one of their photos, describing the action and the user involved; opening notifications shows them newest first and marks them read; delivered in-app only, with no activity email sent.

### REQ-FEAT-MODERATION-ADMIN · approved · source: requirements:Moderation & admin

Covers reporting content, admin review of the moderation queue, and banning users.

- Report a photo or comment: logged-in user reports a photo or comment, optionally with a reason, recorded in the admin moderation queue; reporting the same item again tells the user it is already reported and records no duplicate.
- Review the moderation queue: admin opens the queue to see reported photos/comments with their reports and open each item; removing an item takes it out of all public views and resolves the related reports.
- Ban a user: admin can ban a user, ending their sessions, stopping login, and removing their profile and photos from public discovery; a banned user attempting to log in is refused with a message that the account is banned.

**Related:** REQ-NFR-005

### REQ-NFR-001 · approved · source: requirements:NFR-001

[security] Passwords must be stored only as a hash, never plain text.

The system stores account passwords only as a hash and never in plain text, including when a password is changed through the forgotten-password reset flow.

**Related:** REQ-FEAT-SIGNIN

### REQ-NFR-002 · approved · source: requirements:NFR-002

[security] Sessions must expire and can be ended immediately by logout or admin action.

A logged-in session expires once its inactivity or absolute lifetime is exceeded, and ends immediately on logout or when an admin deactivates or bans the account; protected pages and the API cannot be accessed without logging in again afterward.

**Related:** REQ-FEAT-SIGNIN

### REQ-NFR-003 · approved · source: requirements:NFR-003

[security] Login failures must show a single generic error that doesn't reveal which field was wrong.

When login fails, the user is shown a single generic error that does not reveal whether the email or the password was incorrect.

**Related:** REQ-FEAT-SIGNIN

### REQ-NFR-004 · approved · source: requirements:NFR-004

[security] Verification and password-reset links must expire and be single-use.

Email verification and password-reset links stop working once expired or already used, and the user is offered a way to request a new one.

**Related:** REQ-FEAT-SIGNIN

### REQ-NFR-005 · approved · source: requirements:NFR-005

[security] Moderation tools must be restricted to admins only.

Only users signed in as an admin can open the moderation queue, remove reported content or ban users; a regular user attempting to reach these tools is denied access.

**Related:** REQ-FEAT-MODERATION-ADMIN

### REQ-NFR-006 · approved · source: requirements:NFR-006

[security] Delete actions are restricted to content owners (and, for comments, also the photo owner).

Delete actions are offered and allowed only to the owner of a photo; comment deletion is allowed only to the comment's author or the owner of the photo it sits on; no delete action is available on content a user does not own.

**Related:** REQ-FEAT-PHOTOS, REQ-FEAT-LIKES-COMMENTS

### REQ-NFR-007 · approved · source: requirements:NFR-007

[privacy] Confirmed account deletion must remove/anonymise data and end public discoverability.

When a user confirms account deletion, their account, profile, photos and personal data are removed or anonymised, their sessions end, and their username and profile are no longer publicly discoverable.

**Related:** REQ-FEAT-SIGNIN

### REQ-NFR-008 · approved · source: requirements:NFR-008

[compliance] Minimum age self-attestation (13+) is required at signup, and a published privacy policy covering GDPR-style data handling and the minimum-age notice must be readable from signup and settings.

Registration requires the user to self-attest they are at least 13 years old, and signup is rejected otherwise; a basic privacy policy covering GDPR-style data handling and the minimum-age notice is published and readable from the signup and settings pages. Note: input does not name a specific industry/domain-skill regulation beyond this GDPR-style reference, so no additional regulatory mapping is asserted here.

**Related:** REQ-FEAT-SIGNIN

### REQ-NFR-009 · approved · source: requirements:NFR-009

[performance] Photos must be resized server-side into thumbnail/display versions, processed in the background, to keep loading and uploads fast.

Uploaded images are resized and compressed server-side into a thumbnail and a display version so that grids and feeds use thumbnails and the detail view uses the display version, keeping photo loading fast; this processing happens in the background so uploads feel instant.

**Related:** REQ-FEAT-PHOTOS

### REQ-NFR-010 · approved · source: requirements:NFR-010

[usability] The product must be a responsive, mobile-friendly web app with no-reload interactions.

The product is delivered as a responsive, mobile-friendly web app where interactions such as infinite-scroll feeds and like/comment counts update without a full page reload.

**Related:** REQ-STACK

### REQ-NFR-011 · approved · source: requirements:NFR-011

[scalability, accepted risk] First version is sized for hundreds to a few thousand users; large-scale performance tuning is explicitly deprioritised.

This first version targets hundreds to a few thousand users, and shipping a solid first version is prioritised over large-scale performance tuning. Target: hundreds to a few thousand users. Flagged in the input as an accepted risk.

**Related:** REQ-STACK
<!-- sdlc:auto:end narrative -->

<!-- sdlc:auto:start summary -->
**Requirements version:** v2  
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
