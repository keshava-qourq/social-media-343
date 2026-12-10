# Planning

> Maintained by QuorQ AI SDLC. Text between `sdlc:auto` markers is regenerated; anything outside them is yours and is kept.

<!-- sdlc:auto:start narrative -->
### EPIC-001 · approved · source: planning:EPIC-001

Open public signup, login and logout using email and password, with verifiable session security and signup-time age attestation and privacy acceptance.

Assumptions: free product, no payments/billing/tiers; email+password only, no social login/SSO; minimum registration age 13+, self-attested; transactional email (verification/reset) sent via a credentialed email provider, not used for activity alerts.

**Related:** US-001, US-002, US-003, US-004, US-005, US-006

### EPIC-002 · approved · source: planning:EPIC-002

Publicly discoverable profiles showing avatar, bio and a photo grid, editable by their owner.

**Related:** US-007, US-008

### EPIC-003 · approved · source: planning:EPIC-003

Users upload JPG/PNG photos up to 5MB with a plain-text caption; images are resized server-side into display and thumbnail versions and stored in Amazon S3; users can delete their own photos.

Assumptions: photos stored in Amazon S3, requiring storage credentials; captions are plain text with a length limit. Explicitly no in-app filters, cropping editor, or video.

**Related:** US-009, US-010, US-011

### EPIC-004 · approved · source: planning:EPIC-004

Users can follow and unfollow other users, which determines whose photos appear in their home feed.

**Related:** US-012

### EPIC-005 · approved · source: planning:EPIC-005

A home feed of photos from followed users, newest first, with pagination/infinite scroll.

**Related:** US-013, US-014

### EPIC-006 · approved · source: planning:EPIC-006

Users can like a photo once each and leave flat, non-threaded plain-text comments with a length limit.

**Related:** US-015, US-016

### EPIC-007 · approved · source: planning:EPIC-007

Users find others via username/name search and an explore page of recent or popular public photos; no algorithmic suggested-users recommendations.

**Related:** US-017, US-018

### EPIC-008 · approved · source: planning:EPIC-008

Users receive in-app notifications for new followers, likes, and comments; email is reserved for verification/reset only, not activity alerts.

**Related:** US-019

### EPIC-009 · approved · source: planning:EPIC-009

Users can report photos and comments; admins review a moderation queue, remove content, and ban users. Automated AI content screening is out of scope.

**Related:** US-020, US-021, US-022
<!-- sdlc:auto:end narrative -->
