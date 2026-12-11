# Deployment Guide

> Maintained by QuorQ AI SDLC. Text between `sdlc:auto` markers is regenerated; anything outside them is yours and is kept.

<!-- sdlc:auto:start how-it-deploys -->
Pushes to `main` run `.github/workflows/deploy.yml`, which builds the API image (if there is a backend) and deploys the SPA to AWS Amplify. Commits touching only `docs/sdlc/**` don't deploy. Deployments can also be started from the platform's Deployment tab.
<!-- sdlc:auto:end how-it-deploys -->

<!-- sdlc:auto:start environments -->
| Name | Service | Runtime | Scaling | Environment |
|---|---|---|---|---|
| web-spa | React 19 static SPA | Static site hosting (S3 + CloudFront) | CDN edge cache | dev |
| api-service | FastAPI 0.115 (Uvicorn) | Python 3.12 container on AWS (ECS/Fargate or EC2) | 1 container for dev, horizontal later | dev |
| image-worker | Redis-queue worker with Pillow | Python 3.12 container on AWS | 1 worker for dev | dev |
| postgres | PostgreSQL 16 | Amazon RDS for PostgreSQL 16 (or container for dev) | single instance | dev |
| redis | Redis 7 queue | redis:7-alpine container (or ElastiCache) | single node | dev |
| s3-cdn | Amazon S3 + CloudFront | AWS managed | managed | dev |
| sendgrid | SendGrid transactional email | SaaS | managed | dev |
<!-- sdlc:auto:end environments -->

<!-- sdlc:auto:start live -->
**Frontend URL:** https://paa340cee7d7c.d3j61xaup4zgrx.amplifyapp.com

**Backend URL:** https://52-10-160-104.sslip.io/apps/aa340cee7d7c/

**Database:** PostgreSQL · app

**Version:** 77e907620ae2

**Commit:** `77e9076`

**Finished:** 2026-12-11
<!-- sdlc:auto:end live -->

<!-- sdlc:auto:start topology -->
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
<!-- sdlc:auto:end topology -->
