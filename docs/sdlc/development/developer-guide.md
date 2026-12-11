# Developer Guide

> Maintained by QuorQ AI SDLC. Text between `sdlc:auto` markers is regenerated; anything outside them is yours and is kept.

<!-- sdlc:auto:start status -->
_Up to date._
<!-- sdlc:auto:end status -->

<!-- sdlc:auto:start source -->
Generated from commit `b7f43bd` · model `claude-sonnet-5`
<!-- sdlc:auto:end source -->

<!-- sdlc:auto:start overview -->
social-media-343 is a two-part, AI-SDLC-generated Instagram-style app: a React 19 + Vite single-page frontend (src/screens one module per approved screen, running on seeded sample data) and a FastAPI 0.115 backend. The backend has a real auth slice implemented (signup, login/me, logout, email verification, password reset) backed by SQLAlchemy models and Alembic migrations against PostgreSQL in production (SQLite by default locally); every other declared endpoint is a typed stub (StubResponse) scaffolded from the approved API spec but not yet implemented. The frontend is not yet wired to this backend; its API client is generated from the backend's OpenAPI document via openapi-typescript.
<!-- sdlc:auto:end overview -->

<!-- sdlc:auto:start prerequisites -->
- Python 3.12 (matches backend/Dockerfile's python:3.12-slim)
- Node.js with npm (for the Vite/React 19 frontend)
- Docker and Docker Compose (optional, to run the PostgreSQL 16 and Redis services in docker-compose.yml)
- PostgreSQL 16 (required for the backend's integration test suite per TESTING.md; not required to run the app itself, which defaults to SQLite)
<!-- sdlc:auto:end prerequisites -->

<!-- sdlc:auto:start setup -->
1. Clone the repository.
2. Backend: cd backend
3. Create and activate a virtual environment, e.g. python -m venv .venv && source .venv/bin/activate
4. Install backend dependencies: pip install -r requirements.txt
5. (Optional) copy the root .env.example to .env and adjust values such as DATABASE_URL or ALLOWED_ORIGINS for your environment; the app runs with SQLite and permissive localhost CORS if left unset.
6. Start the backend: uvicorn app.main:app --reload (this runs Alembic migrations and seeds initial users on startup; serves on http://localhost:8000).
7. In a second terminal, go to the frontend: cd frontend
8. Install frontend dependencies: npm install
9. Start the frontend: npm run dev (serves the SPA against its seeded sample data, not yet the backend above).
<!-- sdlc:auto:end setup -->

<!-- sdlc:auto:start run -->
| Name | Command | Description |
|---|---|---|
| backend dev | `uvicorn app.main:app --reload` | Runs the FastAPI backend from backend/, applying Alembic migrations and seeding data on startup. |
| frontend dev | `npm run dev` | Starts the Vite dev server for the React SPA (run from frontend/). |
| frontend build | `npm run build` | Bundles the frontend with Vite; does not typecheck. |
| frontend preview | `npm run preview` | Serves the production build locally. |
| infra services | `docker-compose up` | Starts PostgreSQL 16 and Redis 7 containers defined for the project (db on 5432, redis-queue on 6379). |
| generate API client | `npm run gen:api` | Exports the backend's OpenAPI document and regenerates frontend/src/api/schema.ts via openapi-typescript (run from frontend/, requires backend/.venv). |
<!-- sdlc:auto:end run -->

<!-- sdlc:auto:start structure -->
| Path | Purpose |
|---|---|
| `.devcontainer` | Dev container configuration. |
| `.github/workflows` | CI/CD; deploy.yml builds and pushes the backend image to ECR and deploys the frontend build to AWS Amplify via OIDC. |
| `.quorq` | Quorq AI SDLC platform metadata (project-start, handoff) for this generated project. |
| `backend` | FastAPI service: app code, Alembic migrations, tests and scripts. |
| `backend/app` | Application package: main.py entrypoint, database.py engine/session, models.py, schemas.py, auth.py, services.py, seed.py, errors.py, api_model.py. |
| `backend/app/routers` | One router per architecture component (signup, auth/email-verification, password_reset, sessions). |
| `backend/alembic` | Alembic environment and versioned migrations that define the database schema. |
| `backend/scripts` | Helper scripts: export_openapi.py (feeds npm run gen:api) and smoke.py. |
| `backend/tests` | Pytest suite split into unit/ and integration/ tests. |
| `frontend` | React 19 + Vite SPA: approved screens, generated API client, config and tests. |
| `frontend/src/screens` | One module per approved screen (Auth, Feed, Profile, Discover, PhotoDetail, AdminModeration), each with a colocated test. |
| `frontend/src/blocks` | Reusable composed page/list/table/form building blocks and theming primitives used by the screens. |
| `frontend/src/lib` | Shared utilities: api.ts (base URL/session token), ui.tsx, icons.tsx, brand.ts, navigate.ts. |
| `frontend/src/api` | Generated OpenAPI client (openapi.json, schema.ts, client.ts); not hand-edited. |
| `frontend/e2e` | Playwright acceptance tests and support fixtures. |
<!-- sdlc:auto:end structure -->

<!-- sdlc:auto:start conventions -->
- Backend routers are organized one per architecture component (signup.py, auth.py, password_reset.py, sessions.py), each scoped under the /auth prefix and tagged "Auth".
- All Pydantic request/response models inherit ApiModel (app/api_model.py) so JSON payloads use camelCase.
- Business logic (uniqueness checks, hashing, token issuing/expiry, email sending) lives in app/services.py; routers only validate input and call into it.
- Database schema is managed entirely through Alembic migrations (backend/alembic/versions); SQLAlchemy's create_all is never used, and the app runs `alembic upgrade head` on startup.
- Unimplemented endpoints return a typed StubResponse placeholder rather than an error, keeping the OpenAPI document complete before handlers exist.
- Frontend screens live one-per-file under src/screens, each with a colocated *.test.tsx; App.tsx owns the route table and nav shell.
- The frontend API client (src/api/schema.ts, openapi.json) is generated via `npm run gen:api` from the backend's OpenAPI spec and must not be hand-edited.
- Shared UI/brand vocabulary is centralized in src/lib/ui.tsx, icons.tsx, brand.ts and index.css for screens to build against.
- Session tokens are bearer tokens stored in localStorage (src/lib/api.ts), not cookies, since frontend and API run on different origins when deployed.
<!-- sdlc:auto:end conventions -->

<!-- sdlc:auto:start testing -->
| Name | Command | Description |
|---|---|---|
| backend tests | `pytest` | Runs backend unit and integration tests (backend/tests); writes JUnit XML to reports/junit/pytest.xml. Requires PostgreSQL per TESTING.md. |
| backend lint | `ruff check .` | Lints the backend codebase. |
| frontend unit tests | `npm run test` | Runs Vitest component tests colocated with screens/components; writes JUnit XML to reports/junit/vitest.xml. |
| frontend e2e tests | `npm run test:e2e` | Runs Playwright acceptance tests from frontend/e2e; builds/serves the app locally unless E2E_BASE_URL is set (run `npm run test:e2e:install` once first). |
| frontend typecheck | `npm run typecheck` | Runs tsc --noEmit; not run by `npm run build`, so worth running separately. |
| frontend lint | `npm run lint` | Runs ESLint over the frontend app; this is the gate the platform runs during development. |
<!-- sdlc:auto:end testing -->

<!-- sdlc:auto:start troubleshooting -->
| Problem | Solution |
|---|---|
| Frontend calls to the backend are blocked by the browser (CORS error). | Set the ALLOWED_ORIGINS environment variable on the backend to a comma-separated list including the frontend's origin; it defaults to http://localhost:5173 and http://127.0.0.1:5173 for local dev. |
| `pytest` fails or can't connect to a database when run locally. | The test suite expects PostgreSQL (see TESTING.md); start it with `docker-compose up db` and point DATABASE_URL at it, or otherwise satisfy backend/tests/conftest.py's requirements. |
| Backend fails to start with an error about alembic.ini or migrations. | Run uvicorn from the backend/ directory so alembic.ini and the alembic/ folder are found beside app/, as app/main.py expects. |
| `npm run build` succeeds but the app breaks in ways tsc would have caught. | `npm run build` does not typecheck; run `npm run typecheck` (tsc --noEmit) separately before relying on a build. |
| `npm run test:e2e` fails immediately with a missing browser error. | Run `npm run test:e2e:install` once to fetch the Chromium build Playwright needs. |
| Screens appear to work but show no real backend data. | This is expected: per frontend/README.md the screens currently run on seeded sample data, not live calls to the backend's implemented endpoints. |
<!-- sdlc:auto:end troubleshooting -->
