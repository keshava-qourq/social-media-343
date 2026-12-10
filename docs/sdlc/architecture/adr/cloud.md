<!-- sdlc:auto:start adr -->
# ADR-0004: Use AWS for Cloud

Status: Accepted  
Date: 2026-12-10

## Context and Problem Statement

Which Cloud technology does the project use? Decided in architecture v1.

## Considered Options

- AWS
- Google Cloud
- Azure

## Decision Outcome

Chosen option: AWS, because Approved stack. S3 plus CloudFront store and serve uploaded photos publicly worldwide, with RDS for PostgreSQL and container hosting for the API and worker under one account and bill.

## Consequences

Some AWS-specific configuration (IAM, bucket policy, CloudFront) is needed; widely documented, which suits a first launch.
<!-- sdlc:auto:end adr -->