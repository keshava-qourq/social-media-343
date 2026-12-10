<!-- sdlc:auto:start adr -->
# ADR-0001: Use React 19 for Frontend

Status: Accepted  
Date: 2026-12-10

## Context and Problem Statement

Which Frontend technology does the project use? Decided in architecture v1.

## Considered Options

- React 19
- Vue
- Svelte

## Decision Outcome

Chosen option: React 19, because Approved stack. Delivers the responsive image-heavy SPA with infinite-scroll feeds and live-updating like/comment counts and in-app notifications without page reloads, and stores the opaque session token to send as Authorization: Bearer.

## Consequences

A SPA needs client-side routing and its own build/deploy to static hosting; the API base URL is injected via VITE_API_BASE_URL since frontend and API are separate origins.
<!-- sdlc:auto:end adr -->