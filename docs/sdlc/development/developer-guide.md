# Developer Guide

> Maintained by QuorQ AI SDLC. Text between `sdlc:auto` markers is regenerated; anything outside them is yours and is kept.

<!-- sdlc:auto:start status -->
_Up to date._
<!-- sdlc:auto:end status -->

<!-- sdlc:auto:start source -->
Generated from commit `77e9076` · model `claude-sonnet-5`
<!-- sdlc:auto:end source -->

<!-- sdlc:auto:start overview -->
social-media-343 is a generated Instagram-style photo-sharing app built as two separate applications in one repo: a React 19 + Vite SPA (frontend/) whose screens were already design-approved and run on seeded sample data, and a FastAPI 0.115 service (backend/) that implements the approved API spec behind SQLAlchemy models and Alembic migrations, backed by PostgreSQL in deployment (SQLite by default for local dev). The two are not yet wired together: the frontend's generated OpenAPI-typed client exists, but screens still read seeded data rather than calling the live backend. Deployment is handled by a GitHub Actions workflow that builds the backend Docker image to ECR and publishes the frontend bundle to AWS Amplify.
<!-- sdlc:auto:end overview -->

<!-- sdlc:auto:start prerequisites -->
- Node.js (for Vite 6 / React 19 frontend tooling)
- Python 3.12 (matches backend/Dockerfile)
- pip
- Docker and Docker Compose (for local PostgreSQL + Redis via docker-compose.yml)
- PostgreSQL 16 (required to run backend pytest suite, per TESTING.md)
<!-- sdlc:auto:end prerequisites -->

<!-- sdlc:auto:start setup -->
1. Clone the repository.
2. Copy .env.example to .env and fill in any required values (file present at repo root).
3. Optional: run `docker-compose up -d` at the repo root to start PostgreSQL and Redis locally.
4. cd backend && pip install -r requirements.txt
5. Backend defaults to a local SQLite file (app.db) if DATABASE_URL is not set; set DATABASE_URL to point at the docker-compose Postgres instance if you want parity with deployment.
6. cd backend && uvicorn app.main:app --reload (runs Alembic migrations and seeds initial users on startup)
7. cd frontend && npm install
8. cd frontend && npm run dev
<!-- sdlc:auto:end setup -->

<!-- sdlc:auto:start run -->
| Name | Command | Description |
|---|---|---|
| backend dev server | `uvicorn app.main:app --reload` | Runs the FastAPI app from backend/, applying Alembic migrations and seeding users on startup |
| frontend dev server | `npm run dev` | Starts the Vite dev server for the React SPA (run from frontend/) |
| frontend build | `npm run build` | Bundles the frontend with Vite; does not typecheck |
| frontend preview | `npm run preview` | Serves the production build locally |
| generate API client | `npm run gen:api` | Exports the backend's OpenAPI spec and regenerates frontend/src/api/schema.ts via openapi-typescript (run from frontend/, needs backend/.venv) |
| docker-compose services | `docker-compose up -d` | Starts local PostgreSQL (db) and Redis (redis-queue) containers defined at repo root |
<!-- sdlc:auto:end run -->

<!-- sdlc:auto:start structure -->
| Path | Purpose |
|---|---|
| `backend/app` | FastAPI application: entrypoint (main.py), models, schemas, auth, services (business logic), errors, seed data |
| `backend/app/routers` | One router module per API component (account, auth, follows, password_reset, profile, sessions, signup, users) |
| `backend/alembic` | Alembic migration environment and versioned schema migrations, applied automatically at app startup |
| `backend/tests` | Pytest unit and integration tests, organized by unit/ and integration/ |
| `backend/scripts` | Utility scripts: exporting the OpenAPI spec and a smoke test |
| `frontend/src/screens` | One module per approved UI screen (Auth, Feed, Profile, Discover, PhotoDetail, AdminModeration) |
| `frontend/src/blocks` | Reusable composed UI building blocks (forms, tables, lists, page layouts) screens are built from |
| `frontend/src/lib` | Shared frontend utilities: API base URL/session token handling (api.ts), UI primitives, icons, brand tokens, navigation |
| `frontend/src/api` | Generated OpenAPI client and types (client.ts, schema.ts, openapi.json) produced by npm run gen:api |
| `frontend/e2e` | Playwright end-to-end acceptance specs |
| `.github/workflows` | CI/CD: deploy.yml builds/pushes the backend image and deploys the frontend to AWS Amplify on push to main |
| `.quorq` | Platform metadata for the Quorq AI SDLC generator (handoff/project-start records) |
<!-- sdlc:auto:end structure -->

<!-- sdlc:auto:start conventions -->
- One FastAPI router per architecture component, each included in app/main.py; routers stay thin and delegate business logic to app/services.py
- All API request/response models inherit ApiModel (app/api_model.py) so JSON fields are camelCase while Python code stays snake_case
- Reusable error responses are defined as (status_code, message) tuples in app/errors.py and referenced in route `responses=` metadata
- Database schema changes go through Alembic migrations in backend/alembic/versions/, never SQLAlchemy create_all; the app runs `alembic upgrade head` at startup
- Backend session-per-request via the `get_db` FastAPI dependency; `current_user`/`require_admin` dependencies in app/auth.py guard protected routes
- Frontend: one screen module per approved design under src/screens/, built from shared blocks/UI vocabulary in src/blocks and src/lib/ui.tsx; screens currently render seeded sample data rather than calling the backend
- Frontend API types/client are generated, not hand-written (npm run gen:api); generated files (src/api/schema.ts, src/api/client.ts) are excluded from lint coverage expectations
- Component tests live beside the code they test (e.g. Auth.test.tsx next to Auth.tsx); Playwright specs live separately under e2e/
<!-- sdlc:auto:end conventions -->

<!-- sdlc:auto:start testing -->
| Name | Command | Description |
|---|---|---|
| backend tests | `pytest` | Runs backend unit and integration tests from backend/; requires a PostgreSQL database per TESTING.md, and writes a JUnit report to reports/junit/pytest.xml |
| backend lint | `ruff check .` | Lints the backend codebase (run from backend/) |
| backend format | `ruff format .` | Formats the backend codebase (run from backend/) |
| frontend unit tests | `npm run test` | Runs Vitest component tests under src/ with coverage and a JUnit report |
| frontend typecheck | `npm run typecheck` | Runs tsc --noEmit; not enforced by npm run build |
| frontend lint | `npm run lint` | Runs ESLint over the frontend app |
| frontend e2e tests | `npm run test:e2e` | Runs Playwright acceptance specs from frontend/e2e; builds/serves the app and boots the backend locally unless E2E_BASE_URL is set |
| install Playwright browser | `npm run test:e2e:install` | Installs the Chromium browser Playwright needs before running test:e2e |
<!-- sdlc:auto:end testing -->

<!-- sdlc:auto:start troubleshooting -->
| Problem | Solution |
|---|---|
| `pytest` fails or can't connect to a database in backend/ | The backend test suite requires PostgreSQL (see TESTING.md); start one locally, e.g. with `docker-compose up -d db`, and point DATABASE_URL at it before running pytest. |
| Frontend calls to the API fail with a CORS error in the browser | Set the backend's ALLOWED_ORIGINS environment variable to include the frontend's origin; it defaults to the Vite dev server origins (http://localhost:5173, http://127.0.0.1:5173) only. |
| `npm run build` succeeds but the app behaves oddly or CI deploy fails on type errors | Run `npm run typecheck` (tsc --noEmit) separately — the build step does not typecheck. |
| `npm run test:e2e` fails to start or times out | Run `npm run test:e2e:install` first to fetch the Chromium browser; Playwright will boot the backend (uvicorn) and frontend (build+preview) locally unless E2E_BASE_URL points at a deployed instance. |
| Backend fails to start with an error about alembic.ini being missing | Ensure alembic.ini and the alembic/ directory are present alongside backend/app (the Dockerfile copies both); the app runs migrations at startup via prepare_database(). |
<!-- sdlc:auto:end troubleshooting -->
