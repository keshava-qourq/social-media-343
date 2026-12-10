<!-- sdlc:auto:start adr -->
# ADR-0002: Use FastAPI 0.115 for Backend

Status: Accepted  
Date: 2026-12-10

## Context and Problem Statement

Which Backend technology does the project use? Decided in architecture v1.

## Considered Options

- FastAPI 0.115
- Django REST Framework
- Flask

## Decision Outcome

Chosen option: FastAPI 0.115, because Approved stack. Lean async JSON framework for auth, uploads, follows, likes, comments, notifications and moderation that pairs naturally with Pillow for the server-side resize step and with a Redis queue worker.

## Consequences

Minimal batteries-included tooling means auth, sessions and admin are hand-built; kept small to match the lightweight scope.
<!-- sdlc:auto:end adr -->