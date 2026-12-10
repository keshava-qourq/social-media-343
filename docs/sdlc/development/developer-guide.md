# Developer Guide

> Maintained by QuorQ AI SDLC. Text between `sdlc:auto` markers is regenerated; anything outside them is yours and is kept.

<!-- sdlc:auto:start status -->
_Up to date._
<!-- sdlc:auto:end status -->

<!-- sdlc:auto:start source -->
Generated from commit `039a574` · model `claude-sonnet-5`
<!-- sdlc:auto:end source -->

<!-- sdlc:auto:start overview -->
social-media-343 is a generated Instagram-style photo-sharing app split into two independently run applications in one repo. The frontend (`frontend/`) is a Vite + React 19 single-page app whose approved screens currently run on seeded sample data rather than live API calls, built with TypeScript, Tailwind CSS, React Router, React Hook Form/Zod, and an openapi-fetch client generated from the backend's OpenAPI spec. The backend (`backend/`) is a FastAPI 0.115 service using SQLAlchemy 2.0 models and Alembic migrations against PostgreSQL in production (SQLite by default locally); besides `/health` and the `/auth/login` and `/auth/me` endpoints, its routes are typed stubs scaffolded from an approved API spec awaiting implementation.
<!-- sdlc:auto:end overview -->

<!-- sdlc:auto:start prerequisites -->
- Node.js (for the frontend's Vite 6 / React 19 toolchain)
- Python 3.12 (matches backend/Dockerfile)
- pip
- PostgreSQL 16 (approved database; required for backend tests per TESTING.md, optional for local dev which defaults to SQLite)
- Docker and Docker Compose (optional, to run db/redis-queue services from docker-compose.yml)
<!-- sdlc:auto:end prerequisites -->

<!-- sdlc:auto:start setup -->
1. Clone the repository
2. Copy `.env.example` to `.env` and fill in any required values
3. cd frontend && npm install
4. cd backend && pip install -r requirements.txt
5. (optional) docker compose up -d to start the PostgreSQL and Redis services defined in docker-compose.yml
6. Start the backend: cd backend && uvicorn app.main:app --reload
7. Start the frontend: cd frontend && npm run dev
<!-- sdlc:auto:end setup -->

<!-- sdlc:auto:start run -->
| Name | Command | Description |
|---|---|---|
| frontend dev | `npm run dev` | Starts the Vite dev server for the React SPA |
| frontend build | `npm run build` | Bundles the frontend app (does not typecheck) |
| frontend preview | `npm run preview` | Serves the production build locally |
| backend dev | `uvicorn app.main:app --reload` | Runs the FastAPI app with auto-reload; applies Alembic migrations and seeds users on startup |
| docker compose | `docker compose up -d` | Starts the PostgreSQL (db) and Redis (redis-queue) containers used by the backend |
<!-- sdlc:auto:end run -->

<!-- sdlc:auto:start structure -->
| Path | Purpose |
|---|---|
| `frontend` | Vite + React SPA: approved screens, blocks/UI library, API client, config (Vite, ESLint, Tailwind, TypeScript) |
| `frontend/src` | Application source: blocks (UI building blocks), lib (api, icons, navigate, ui helpers), api (generated client/schema), entry point main.tsx |
| `frontend/e2e` | Playwright end-to-end acceptance tests and support helpers |
| `backend` | FastAPI service: app package, Alembic migrations, Dockerfile, tests, requirements |
| `backend/app` | Application code: main entrypoint, models, schemas, auth, database engine/session, services, seed data, routers |
| `backend/alembic` | Alembic migration environment and versioned migration scripts |
| `backend/tests` | Pytest unit and integration tests (auth, health) |
| `backend/scripts` | Utility scripts: OpenAPI export and a smoke test |
| `.devcontainer` | VS Code devcontainer configuration |
| `.quorq` | Quorq AI SDLC platform metadata (handoff.json) |
| `docker-compose.yml` | Local PostgreSQL and Redis services for development |
| `README.md / TESTING.md` | Top-level run instructions and the test case/reporting conventions |
<!-- sdlc:auto:end structure -->

<!-- sdlc:auto:start conventions -->
- Backend request/response models are Pydantic classes extending ApiModel (app/api_model.py), which serializes fields as camelCase JSON while Python code stays snake_case
- One FastAPI router per approved architecture component under app/routers/, included into app/main.py
- Unimplemented routes return a typed StubResponse rather than raising, keeping the service startable and its OpenAPI document complete
- Database schema is managed exclusively via Alembic migrations in backend/alembic/versions/, applied automatically on app startup (never via create_all)
- SQLAlchemy models use typed `Mapped[...]`/`mapped_column` declarative style in app/models.py
- Backend linting/formatting via ruff (ruff.toml); frontend via ESLint (eslint.config.js) and Prettier (.prettierrc)
- Frontend API calls go exclusively through the generated client in src/api/client.ts (via `npm run gen:api`), not raw fetch
- Session auth token is stored in localStorage and sent as a bearer token; CORS allowed origins are controlled via the ALLOWED_ORIGINS env var
- JUnit XML test reports are written to a fixed reports/junit/ path for both frontend and backend test runners, per TESTING.md
<!-- sdlc:auto:end conventions -->

<!-- sdlc:auto:start testing -->
| Name | Command | Description |
|---|---|---|
| frontend unit tests | `npm run test` | Runs Vitest component tests located beside their components |
| frontend lint | `npm run lint` | Runs ESLint over the frontend codebase |
| frontend typecheck | `npm run typecheck` | Runs tsc --noEmit (not run by build) |
| frontend e2e | `npm run test:e2e` | Runs Playwright acceptance tests from the e2e/ folder; `npm run test:e2e:install` installs the Chromium browser first |
| backend tests | `pytest` | Runs backend unit and integration tests; requires PostgreSQL per TESTING.md |
| backend lint | `ruff check .` | Lints the backend Python code |
| backend format check | `ruff format .` | Formats/checks formatting of backend Python code |
<!-- sdlc:auto:end testing -->

<!-- sdlc:auto:start troubleshooting -->
| Problem | Solution |
|---|---|
| Backend fails to start with an error about alembic.ini missing | Ensure alembic.ini and the alembic/ directory sit beside the app/ folder, as copied by backend/Dockerfile; do not remove them when running locally |
| Frontend requests are blocked by CORS | Set the ALLOWED_ORIGINS env var on the backend to include the frontend's origin (defaults to http://localhost:5173 and http://127.0.0.1:5173 in development) |
| `pytest` can't import `app` when run from backend/ | Run pytest from the backend/ directory so pytest.ini's `pythonpath = .` setting applies, or ensure you invoke `pytest` (not a test file directly) from that directory |
| Backend tests fail against the default SQLite database | Point DATABASE_URL at a PostgreSQL instance (e.g. via docker compose up -d) as described in TESTING.md, since backend tests require PostgreSQL |
| Frontend can't reach the backend API | Set VITE_API_BASE_URL to the backend's URL (defaults to http://localhost:8000) and VITE_API_PROJECT_ID to the shared bearer value if required |
<!-- sdlc:auto:end troubleshooting -->
