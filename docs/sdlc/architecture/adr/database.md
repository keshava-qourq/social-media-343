<!-- sdlc:auto:start adr -->
# ADR-0003: Use PostgreSQL 16 for Database

Status: Accepted  
Date: 2026-12-10

## Context and Problem Statement

Which Database technology does the project use? Decided in architecture v1.

## Considered Options

- PostgreSQL 16
- MySQL
- SQLite

## Decision Outcome

Chosen option: PostgreSQL 16, because Approved stack. Models the relational data cleanly and enforces one-like-per-user and unique email/username at the database level, and powers feed, grids and username/name search for a few thousand users without a separate search engine.

## Consequences

Username/name search uses SQL ILIKE/trigram indexes rather than a dedicated search service, which is ample at this scale.
<!-- sdlc:auto:end adr -->