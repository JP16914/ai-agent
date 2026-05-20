# DevFlow Agent

DevFlow Agent is an AI sprint, code-risk, bug-memory, and release-readiness manager for small engineering teams.
The current UI uses the Voxel AI Chat design system from the supplied zip: frosted sidebar, teal active conversation pill, threaded chat bubbles, chip composer, and footprint-style avatar marks.
It also uses the supplied author assets for `thien nguyen` and `phuoc nguyen` in the project author rail.

## First Goal

The first implementation goal is Phase 0: Project Foundation.

Phase 0 is complete when the app has:

- A TypeScript/Next.js project scaffold.
- Baseline scripts for development, build, typecheck, lint, and tests.
- Environment validation.
- A real-source upload flow that starts empty until the developer provides files or repository access.
- A Voxel AI Chat-style shell for release readiness, GitLab write safety, and MongoDB bug memory.
- First tests for the foundation.

## Local Setup

```powershell
npm.cmd install
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
npm.cmd run verify
npm.cmd run dev
```

Then open `http://localhost:3000`.

## MongoDB Setup

The backend now has real API routes for chat turns and bug memory:

- `POST /api/chat` builds the agent reply on the server and saves chat/release reports when MongoDB is configured.
- `GET /api/bug-memory?projectId=local-devflow-agent` reads saved bug-memory records.
- `POST /api/bug-memory` saves bug-memory records for future release checks.

MongoDB is required for persistent memory. It is not required just to open the UI or run uploaded-file release checks.

Use one of these options:

- MongoDB Atlas: set `MONGODB_URI` in `.env` to your Atlas connection string.
- Local MongoDB without Docker: install MongoDB locally and use `mongodb://localhost:27017/devflow_agent`.
- Local MongoDB with Docker: run `docker compose up -d mongodb`, then use `mongodb://localhost:27017/devflow_agent`.

Docker is optional. Use it if you want a quick local MongoDB without installing MongoDB directly.

## Docker Setup

To run the full app stack in Docker:

```powershell
docker compose up --build
```

Then open `http://localhost:3000`.

Useful Docker commands:

```powershell
docker compose up --build -d
docker compose logs -f app
docker compose down
docker compose down -v
```

Inside Docker, the app connects to MongoDB through the compose service name:

```env
MONGODB_URI=mongodb://mongodb:27017/devflow_agent
```

The default Docker compose setup passes only non-secret local settings. Add GitLab tokens to the compose environment only when you are ready to test connected GitLab reads/writes, and do not paste `docker compose config` output publicly because it can expand secrets.

For local non-Docker development, keep using:

```env
MONGODB_URI=mongodb://localhost:27017/devflow_agent
```

## Project Docs

- `planning.md`: test-first project plan and cost planning.
- `codex.md`: daily execution log and operating rules.
- `design.md`: frontend, chat UI, and system architecture.
