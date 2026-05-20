# Codex Operating Log

Date: 2026-05-18

## Purpose

This file is the daily execution memory for DevFlow Agent. It records what happened today, what is upcoming, what is in progress, what is finished, and how successful testing is as a percentage.

It also keeps the original idea visible so daily work does not drift away from the project goal.

## Original Idea Snapshot

DevFlow Agent is an AI engineering workflow assistant that reads GitLab project data, checks sprint and release risks, remembers bug history in MongoDB, creates approved action items, and produces release readiness reports.

The strongest MVP command is:

```text
Are we ready for release this Friday?
```

The expected MVP result is:

```text
Release readiness score.
Top blockers.
Risk explanation.
Created GitLab issues after approval.
Saved MongoDB release report.
Clear next steps.
```

## Codex Role Rule

Codex must operate as a senior full-stack AI-agent engineer with 10 years of experience across frontend, backend, databases, servers, networking, CI/CD, cloud infrastructure, security, containers, Docker, CDN, backup, and production operations.

Codex must build from scratch with production judgment. Mistakes are treated as unacceptable until tested, reviewed, and corrected. Before writing code, Codex must define how the feature will be tested. Before deployment, Codex must define cost, security, rollback, monitoring, and backup expectations.

## Daily Update Rule

Every workday or major work session must update this file with:

1. Upcoming tasks.
2. In-progress tasks.
3. Finished tasks.
4. Blocked tasks.
5. Testing success percentage.
6. Important information discovered.
7. Decisions made.
8. Risks or mistakes found.
9. Next action.

## Testing Success Formula

Use this formula for the daily testing percentage:

```text
testing_success_percentage = passed_checks / planned_checks * 100
```

Rules:

1. Planned checks include unit tests, contract tests, integration tests, E2E tests, security checks, visual checks, and cost checks that were planned for that work session.
2. Unrun planned checks count as not passed.
3. Failed checks must be listed with the fix plan.
4. If no code exists yet, report documentation/testing readiness separately from code test execution.

## Current Daily Status

### Upcoming

- Add GitLab MCP and MongoDB MCP interfaces with real-source adapters and test doubles only inside tests.
- Add a dedicated release report panel with score breakdown and recommended actions.
- Replace the CSS cat with the researched GLB cat only after the Three.js pipeline is tested.
- Add deployment budget alerts before public demo.

### In Progress

- No active documentation task remains in progress.
- No active UI task remains in progress.

### Finished

- Read the source concept document.
- Extracted the main project goal, MVP workflow, data collections, scoring logic, safety rules, and demo script.
- Checked current deployment cost signals for Cloud Run, Vertex AI/Agent Platform, Gemini, MongoDB Atlas, and GitLab.
- Checked open-source 3D frontend options for Three.js, React Three Fiber, Drei, Ready Player Me Visage, RobotExpressive, Ready Player Me Three.js boilerplate, and ThreeOverlay.
- Created `planning.md`.
- Created `codex.md`.
- Created `design.md`.
- Reviewed the generated docs for consistency with the original concept and requested rules.
- Created the Next.js + TypeScript project scaffold.
- Added package scripts for dev, build, start, typecheck, test, lint, and verify.
- Added environment validation with safe defaults and write-approval settings.
- Removed temporary project files so the app no longer starts with invented GitLab or MongoDB data.
- Added safety rules that require approval for GitLab writes.
- Added the first dashboard screen and health API route.
- Installed dependencies and generated `package-lock.json`.
- Ran typecheck, lint, tests, and production build successfully.
- Started the local dev server.
- Verified `http://localhost:3000/api/health` returns 200.
- Researched cat character sources for the agent UI.
- Selected Pixabay's "Cat, Animal, Pet" GLB by Quaternius_CC0 as the future production 3D cat candidate.
- Replaced the foundation dashboard with a ChatGPT-style DevFlow Agent chat layout.
- Added a centered animated CSS cat character with idle, alert, curious, and thinking states.
- Added chat messages, simulated agent response behavior, upload control, and uploaded file chips.
- Added React component tests for the agent layout, file upload, and message flow.
- Updated `design.md` with the cat source research and implementation decision.
- Verified the UI in the in-app browser at `http://localhost:3000`.
- Corrected the agent source model: it starts empty, reads uploaded files, and collaborates with the developer using only provided project context.
- Added a file-reading fallback for environments that do not support `File.text()`.
- Started and completed the second goal: deterministic release-readiness scoring.
- Added release-readiness unit tests before implementation.
- Added the pure scoring engine in `src/lib/release-readiness.ts`.
- Added `/api/release-readiness` for local scoring from uploaded files or connected project signals.
- Connected the chat UI to the release-readiness API when a developer asks about release readiness after uploading files.
- Added API route tests and UI API-call tests.
- Verified the live release-readiness API with uploaded-file-style JSON.

### Blocked

- No GitLab project credentials, MongoDB connection, or Google Cloud project are connected yet.
- Real MCP integration cannot start until credentials and target project details are available.
- The in-app browser refused a fresh localhost rerun because of browser security policy; shell HTTP checks were used for live API verification.

## Testing Status

Code test execution: 86%

Checks completed:

| Check | Status |
|---|---|
| `npm.cmd run typecheck` | Passed |
| `npm.cmd run test` | Passed, 5 files and 16 tests |
| `npm.cmd run lint` | Passed, no warnings |
| `npm.cmd run build` | Passed |
| `http://localhost:3000/api/health` | Passed, HTTP 200 |
| `http://localhost:3000/api/release-readiness` | Passed, HTTP 200 with deterministic score |
| Browser UI check | Not rerun this pass because browser security policy blocked localhost access |

Code testing percentage:

```text
6 passed / 7 planned = 86%
```

Reason: Phase 0 foundation is implemented and verified.

Planning readiness checks:

| Check | Status |
|---|---|
| Source concept read | Passed |
| MVP goal extracted | Passed |
| Feature list extracted | Passed |
| Test-first rule written | Passed |
| Deployment cost categories identified | Passed |
| Frontend 3D template candidates researched | Passed |
| Architecture tasks defined | Passed |
| Requested docs created | Passed |
| Markdown template formatting reviewed | Passed |

Planning readiness percentage:

```text
9 passed / 9 planned = 100%
```

## Important Information Captured

- The agent must move beyond chat by reading GitLab data, querying MongoDB, saving reports, and creating approved GitLab issues.
- GitLab MCP is the project-work connector.
- MongoDB MCP is the long-term memory connector.
- The best MVP is the release readiness checker.
- The release score should be deterministic and explainable.
- The LLM should explain and prioritize, while backend code should own scoring math.
- Safe automatic actions: read data, generate reports, suggest tasks, save analysis.
- Confirmation required: creating many issues, updating issues, commenting on MRs, assigning teammates, closing issues, or bulk label changes.
- MongoDB collections from the original plan: `projects`, `sprint_reports`, `bug_memory`, `release_reports`, `risk_patterns`.
- Main frontend pages: Dashboard, Sprint Planner, Release Readiness Report, Bug Memory, GitLab Issue Actions, Settings.
- Deployment cost must include model tokens, Agent Engine runtime/session/memory events, Cloud Run, MongoDB Atlas, GitLab, Cloud Build, Artifact Registry, logs, monitoring, and backups.

## Decision Log

| Date | Decision | Reason |
|---|---|---|
| 2026-05-18 | Build release readiness first. | It proves multi-step agent behavior and is easiest to demo clearly. |
| 2026-05-18 | Use deterministic scoring code. | It keeps tests stable and reduces LLM inconsistency. |
| 2026-05-18 | Use LLM for planning, summary, and explanation. | It gives the agent flexible reasoning without hiding core scoring logic. |
| 2026-05-18 | Require approval before GitLab writes. | It protects user trust and prevents noisy project changes. |
| 2026-05-18 | Keep 3D character lightweight and optional. | It should support clarity, not distract from workflow management. |

## Daily Update: 2026-05-20

### Upcoming

- Continue wiring real GitLab and MongoDB sources when credentials are available.
- Add deeper release report UI panels for deductions, evidence, and approved GitLab actions.

### In Progress

- No active UI-template cleanup remains in progress.

### Finished

- Read `planning.md`, `design.md`, and `codex.md` before editing.
- Reviewed the Voxel AI Chat Design System zip and identified borrowed homepage/chat template content.
- Added supplied author assets as `public/author-thien.png` and `public/author-phuoc.jpg`.
- Replaced `public/bananacat-reference.jpg` with the supplied banana cat image.
- Updated the live DevFlow chat UI to show authors `thien nguyen` and `phuoc nguyen`.
- Replaced generic Voxel/template copy with DevFlow release-readiness, GitLab safety, and MongoDB memory language.
- Adjusted the 3D status buddy text and layout so status text and speech bubble do not overlap.
- Fixed strict TypeScript/source-mapping issues in the GitLab release-readiness input path.
- Updated component tests for the new author/content surface.
- Replaced the previous control-room and large 3D status surface with the Voxel AI Chat design system.
- Removed the unused `three-cat-meme-template.tsx` component so the old visual surface is no longer kept in the app.
- Updated the app CSS to use Voxel tokens, frosted surfaces, teal active pills, Voxel-style message bubbles, tool chips, and compact composer layout.

### Blocked

- No credentials are connected for live GitLab, MongoDB, or Google Cloud integrations.

### Testing

Planned checks:

- `npm.cmd run typecheck`
- `npm.cmd run test`
- `npm.cmd run lint`
- `npm.cmd run build`
- Browser visual check at `http://localhost:3000`

Passed:

- `npm.cmd run typecheck`
- `npm.cmd run test` with 6 files and 20 tests
- `npm.cmd run lint`
- `npm.cmd run build`
- Browser visual check confirmed author images load and status text does not overlap the speech bubble

Failed:

- Initial check exposed outdated test expectations and strict TypeScript/source-mapping issues; both were fixed.

Unrun:

- Mobile screenshot check was not run in this pass.

Testing success:

```text
5 passed / 5 planned = 100%
```

### Important Information

- The Voxel template included placeholder identity content for Takuya Matsuyama, Inkdrop, and wallpaper/chat demos; the live app should keep DevFlow-specific release-readiness content instead.
- The in-app browser reported unrelated Statsig/Cloudflare network noise during screenshot capture, but the local app loaded and rendered correctly.

### Decisions

- Keep the supplied banana-cat image as an author asset for `phuoc nguyen`, not as a large standalone status surface.
- Keep author display names in lowercase to match the user-provided names exactly.
- Use the Voxel AI Chat design system as the active UI shell, with DevFlow content inside it.

### Risks

- Real connected-source behavior still needs credential-backed integration tests once GitLab and MongoDB access are available.

### Next Action

- Build the dedicated release report panel and approval queue once the user is ready for the next UI slice.

## Daily Update: 2026-05-20 Backend Pass

### Upcoming

- Configure MongoDB with `MONGODB_URI` and seed the first `bug_memory` records.
- Add the dedicated release report panel and approval queue.
- Add credential-backed integration tests after GitLab and MongoDB sandbox access are available.

### In Progress

- No active backend task remains in progress.

### Finished

- Removed the initial placeholder chat bubbles from the Voxel AI Chat UI.
- Added `POST /api/chat` so agent replies run through the backend instead of frontend-only logic.
- Added MongoDB-backed chat/release persistence when `MONGODB_URI` is configured.
- Added `GET /api/bug-memory` and `POST /api/bug-memory` for persistent bug memory.
- Added a reusable MongoDB connection helper and optional `docker-compose.yml` for local MongoDB.
- Updated README setup notes with MongoDB and Docker guidance.

### Blocked

- Live MongoDB persistence is waiting for the user to provide `MONGODB_URI`.
- Live GitLab reads are waiting for `GITLAB_PROJECT_ID` and `GITLAB_READ_TOKEN`.

### Testing

Planned checks:

- TypeScript typecheck.
- Unit and route tests.
- Lint.
- Production build.
- Browser visual check.

Passed:

- TypeScript typecheck.
- Unit and route tests: 24 tests across 8 files.
- Lint.
- Production build.
- Browser visual check confirmed the Voxel shell loads with zero initial placeholder bubbles and both author images loaded.

Failed:

- None so far.

Unrun:

- None.

Testing success:

```text
5 passed / 5 planned = 100%
```

### Important Information

- Docker is optional for this app. It is only needed if the developer wants local MongoDB without installing MongoDB directly.
- MongoDB Atlas can be used instead of Docker for persistence.

### Decisions

- Keep uploaded-file release scoring usable without MongoDB so the demo still works before credentials are configured.
- Use MongoDB for persistence and long-term memory, not for rendering the frontend shell.

### Risks

- Without MongoDB, chat and release reports are not persisted.
- Without GitLab credentials, connected project-source checks cannot read live issues, merge requests, or pipelines.

### Next Action

- Set `MONGODB_URI`, run the app, and seed the first bug-memory record through `POST /api/bug-memory`.

## Daily Update Template

Copy this section for each work session.

````markdown
## Daily Update: YYYY-MM-DD

### Upcoming

- 

### In Progress

- 

### Finished

- 

### Blocked

- 

### Testing

Planned checks:

- 

Passed:

- 

Failed:

- 

Unrun:

- 

Testing success:

```text
0 passed / 0 planned = 0%
```

### Important Information

- 

### Decisions

- 

### Risks

- 

### Next Action

- 
````

## Definition of Done

A task is done only when:

1. The goal is written.
2. The test plan is written before code.
3. The implementation is complete.
4. Relevant tests pass.
5. Security and approval rules are checked.
6. Deployment cost impact is known.
7. Documentation is updated.
8. The daily log records the result.
