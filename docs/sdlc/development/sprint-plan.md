# Sprint Plan

> Maintained by QuorQ AI SDLC. Text between `sdlc:auto` markers is regenerated; anything outside them is yours and is kept.

<!-- sdlc:auto:start sprints -->
## Sprint 1: Sprint 1

Stand up core authentication: signup with hashed passwords and age/privacy attestation, email verification, login/logout, and password reset.

Capacity: 20 points · Committed: 18

| Key | Type | Title | Points | Role | Depends on |
|---|---|---|---|---|---|
| US-001 | Story | Sign up with email and password | 5 | backend-agent | — |
| US-002 | Story | Verify email address | 3 | backend-agent | US-001 |
| US-003 | Story | Log in and log out | 5 | backend-agent | US-001 |
| US-004 | Story | Reset a forgotten password | 5 | backend-agent | US-001 |

## Sprint 2: Sprint 2

Add session expiry/invalidation, account deletion, public profile viewing/editing, and the follow/unfollow relationship.

Capacity: 20 points · Committed: 19

| Key | Type | Title | Points | Role | Depends on |
|---|---|---|---|---|---|
| US-005 | Story | Session security the user can verify | 5 | backend-agent | US-003 |
| US-006 | Story | Delete my account and data | 5 | backend-agent | US-001, US-003, US-005 |
| US-007 | Story | View a public profile | 3 | backend-agent | US-001 |
| US-008 | Story | Edit my profile | 3 | frontend-agent | US-001 |
| US-012 | Story | Follow and unfollow a user | 3 | backend-agent | US-001 |

## Sprint 3: Sprint 3

Ship user search, photo upload with validation, photo deletion, and the core home feed query.

Capacity: 20 points · Committed: 19

| Key | Type | Title | Points | Role | Depends on |
|---|---|---|---|---|---|
| US-009 | Story | Upload a photo with a caption | 8 | backend-agent | US-001 |
| ↳ US-009-T1 | Task | Add photos table migration | — | backend-agent | — |
| ↳ US-009-T2 | Task | Implement POST /photos upload endpoint with validation | — | backend-agent | — |
| ↳ US-009-T3 | Task | Integrate S3 upload for the original file | — | integration-agent | — |
| ↳ US-009-T4 | Task | Build photo upload UI with client-side validation | — | frontend-agent | — |
| US-011 | Story | Delete my own photo | 3 | backend-agent | US-009 |
| US-013 | Story | View my home feed newest first | 5 | backend-agent | US-012, US-009 |
| US-017 | Story | Search for users by username or name | 3 | backend-agent | US-001 |

## Sprint 4: Sprint 4

Build the background image-processing pipeline, infinite-scroll feed, likes, comments, and the explore page.

Capacity: 20 points · Committed: 20

| Key | Type | Title | Points | Role | Depends on |
|---|---|---|---|---|---|
| US-010 | Story | Server-side image processing into display and thumbnail versions | 8 | backend-agent | US-009 |
| ↳ US-010-T1 | Task | Enqueue image-processing job to Redis on upload | — | backend-agent | — |
| ↳ US-010-T2 | Task | Implement Pillow-based resize/compress worker | — | backend-agent | — |
| ↳ US-010-T3 | Task | Store display and thumbnail versions in S3 | — | integration-agent | — |
| ↳ US-010-T4 | Task | Update photo-serving endpoints to return the correct image variant | — | backend-agent | — |
| US-014 | Story | Load more feed items via infinite scroll | 3 | frontend-agent | US-013 |
| US-015 | Story | Like and unlike a photo once per user | 3 | backend-agent | US-009 |
| US-016 | Story | Comment on a photo | 3 | backend-agent | US-009 |
| US-018 | Story | Browse the explore page | 3 | frontend-agent | US-009, US-010 |

## Sprint 5: Sprint 5

Deliver in-app notifications, content reporting, the admin moderation queue, and user banning.

Capacity: 20 points · Committed: 16

| Key | Type | Title | Points | Role | Depends on |
|---|---|---|---|---|---|
| US-019 | Story | Receive in-app notifications for follows, likes and comments | 5 | backend-agent | US-012, US-015, US-016 |
| US-020 | Story | Report a photo or comment | 3 | backend-agent | US-009, US-016 |
| US-021 | Story | Review the moderation queue and remove content | 5 | backend-agent | US-020 |
| US-022 | Story | Ban a user | 3 | backend-agent | US-003, US-021 |

## Sprint 6: Sprint 6

Change requests (CHG-001)

Capacity: 20 points · Committed: 11

| Key | Type | Title | Points | Role | Depends on |
|---|---|---|---|---|---|
| US-023 | Story | Fix input focus loss on sign-in and create-account forms | 3 | frontend-agent | — |
| US-024 | Story | Fix input focus loss on the password reset form | 2 | frontend-agent | — |
| US-025 | Story | Fix input focus loss on the edit-profile bio field | 2 | frontend-agent | — |
| US-026 | Story | Automated typing regression test for the auth page | 2 | qa-agent | — |
| US-027 | Story | Update primary button colour on the auth page | 2 | frontend-agent | — |
| ↳ US-027-T1 | Task | Update primary button style | — | frontend-agent | — |
| ↳ US-027-T2 | Task | Verify colour change across states | — | qa-agent | — |

## Unscheduled

_Nothing unscheduled._
<!-- sdlc:auto:end sprints -->
