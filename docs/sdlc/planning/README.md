# Planning

> Maintained by QuorQ AI SDLC. Text between `sdlc:auto` markers is regenerated; anything outside them is yours and is kept.

<!-- sdlc:auto:start narrative -->
### EPIC-001 · approved · source: planning:EPIC-001

Covers public signup, login/logout, email verification, password reset, verifiable session security, and account deletion, all gated by email+password auth with signup-time age attestation and privacy acceptance.

Goal: Open public signup, login and logout using email and password, with session security the user can verify, and signup-time age attestation and privacy acceptance. Assumptions: free product, no payments/billing; email+password only, no social login/SSO; minimum registration age 13+, self-attested; transactional email (verification/reset) sent via an email provider requiring credentials, not used for activity alerts.

**Related:** US-001, US-002, US-003, US-004, US-005, US-006

### EPIC-002 · approved · source: planning:EPIC-002

Public, discoverable user profiles showing avatar, bio and a photo grid, editable by their owner.

Goal: Publicly discoverable profiles showing an avatar, bio and a grid of the user's photos, which users can edit for their own account.

**Related:** US-007, US-008

### EPIC-003 · approved · source: planning:EPIC-003

Photo upload with caption, server-side resizing/compression into display and thumbnail versions stored in S3, and user-initiated deletion.

Goal: Users upload JPG/PNG photos up to 5MB with a plain-text caption; images are resized/compressed server-side into display and thumbnail versions and stored in Amazon S3. Users can delete their own photos. No in-app filters, cropping editor, or video. Assumptions: photos stored in Amazon S3 requiring storage credentials; captions are plain text with a length limit.

**Related:** US-009, US-010, US-011

### EPIC-004 · approved · source: planning:EPIC-004

Follow/unfollow relationship between users that determines home feed content.

Goal: Users can follow and unfollow other users, which determines whose photos appear in their home feed.

**Related:** US-012

### EPIC-005 · approved · source: planning:EPIC-005

Reverse-chronological home feed of followed users' photos with infinite-scroll pagination.

Goal: A home feed of photos from users the viewer follows, newest first, with pagination/infinite scroll.

**Related:** US-013, US-014

### EPIC-006 · approved · source: planning:EPIC-006

Per-user single likes and flat, length-limited plain-text comments on photos.

Goal: Users can like a photo once each and leave flat (non-threaded) plain-text comments with a length limit.

**Related:** US-015, US-016

### EPIC-007 · approved · source: planning:EPIC-007

User discovery via a username/name search box and an explore page of recent or popular public photos; no algorithmic suggestions.

Goal: Users find others via a search box (by username/name) and an explore page showing recent or popular public photos. No algorithmic suggested-users recommendations.

**Related:** US-017, US-018

### EPIC-008 · approved · source: planning:EPIC-008

In-app-only notifications for new followers, likes and comments; email reserved for verification/reset.

Goal: Users receive in-app notifications for new followers, likes on their photos, and comments on their photos. Email is used only for verification/password reset, not for activity alerts.

**Related:** US-019

### EPIC-009 · approved · source: planning:EPIC-009

User reporting of photos/comments, an admin moderation queue for content removal, and user banning; automated AI screening is out of scope for this version.

Goal: Users can report photos and comments. Admins review a moderation queue and can remove content and ban users. Automated AI content screening is out of scope for this version.

**Related:** US-020, US-021, US-022

### SPRINT-1 · draft · source: planning:Sprint 1

First sprint stands up core authentication: signup with hashed passwords and age/privacy attestation, email verification, login/logout, and password reset. Capacity 20 points.

Goal (as stated): Stand up core authentication: signup with hashed passwords and age/privacy attestation, email verification, login/logout, and password reset. Capacity: 20. Item-to-sprint mapping inferred from goal text matching stories US-001 through US-004; input did not provide an explicit per-sprint item list.

**Related:** EPIC-001, US-001, US-002, US-003, US-004

### SPRINT-2 · draft · source: planning:Sprint 2

Second sprint adds session expiry/invalidation, account deletion, public profile viewing/editing, and the follow/unfollow relationship. Capacity 20 points.

Goal (as stated): Add session expiry/invalidation, account deletion, public profile viewing/editing, and the follow/unfollow relationship. Capacity: 20. Item-to-sprint mapping inferred from goal text matching US-005, US-006, US-007, US-008, US-012; input did not provide an explicit per-sprint item list.

**Related:** US-005, US-006, US-007, US-008, US-012

### SPRINT-3 · draft · source: planning:Sprint 3

Third sprint ships user search, photo upload with validation, photo deletion, and the core home feed query. Capacity 20 points.

Goal (as stated): Ship user search, photo upload with validation, photo deletion, and the core home feed query. Capacity: 20. Item-to-sprint mapping inferred from goal text matching US-017, US-009 (plus its tasks US-009-T1..T4), US-011, US-013; input did not provide an explicit per-sprint item list.

**Related:** US-017, US-009, US-009-T1, US-009-T2, US-009-T3, US-009-T4, US-011, US-013

### SPRINT-4 · draft · source: planning:Sprint 4

Fourth sprint builds the background image-processing pipeline, infinite-scroll feed, likes, comments, and the explore page. Capacity 20 points.

Goal (as stated): Build the background image-processing pipeline, infinite-scroll feed, likes, comments, and the explore page. Capacity: 20. Item-to-sprint mapping inferred from goal text matching US-010 (plus its tasks US-010-T1..T4), US-014, US-015, US-016, US-018; input did not provide an explicit per-sprint item list.

**Related:** US-010, US-010-T1, US-010-T2, US-010-T3, US-010-T4, US-014, US-015, US-016, US-018

### SPRINT-5 · draft · source: planning:Sprint 5

Fifth sprint delivers in-app notifications, content reporting, the admin moderation queue, and user banning. Capacity 20 points.

Goal (as stated): Deliver in-app notifications, content reporting, the admin moderation queue, and user banning. Capacity: 20. Item-to-sprint mapping inferred from goal text matching US-019, US-020, US-021, US-022; input did not provide an explicit per-sprint item list.

**Related:** US-019, US-020, US-021, US-022
<!-- sdlc:auto:end narrative -->
