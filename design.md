# DevFlow Agent Design

Date: 2026-05-18

## Design Goal

DevFlow Agent should feel like an engineering control room, not a marketing site. The first screen should help a student team, startup team, or small engineering team immediately understand:

1. Are we ready to release?
2. What is blocking us?
3. What changed recently?
4. What needs tests?
5. What tasks did the agent create or recommend?
6. What did the agent remember from past bugs?

The design must support serious engineering workflows while still giving the app a memorable identity through a small 3D status character.

## Frontend Product Shape

### Recommended frontend stack

| Area | Choice | Reason |
|---|---|---|
| App framework | Next.js with TypeScript | Strong routing, server actions/API routes if needed, easy deployment. |
| UI | Tailwind CSS or CSS modules | Fast to build, easy to keep dense operational layouts consistent. |
| Data fetching | TanStack Query | Good for loading/error/retry states around agent runs and reports. |
| Forms | React Hook Form + Zod | Strong validation for project connection and release commands. |
| 3D | Three.js + React Three Fiber + Drei | Strong open-source ecosystem for rendering GLTF/GLB characters in React. |
| E2E | Playwright | Required for dashboard, release flow, responsive layout, and canvas checks. |
| Unit/component tests | Vitest + Testing Library | Fast feedback for scoring UI, forms, and report components. |

### Main screens

| Screen | Purpose | Key states to design |
|---|---|---|
| Dashboard | Show current release score, sprint health, open blockers, risky MRs, and latest agent activity. | Empty project, loading, healthy, risky, blocked, service error. |
| Release Readiness | Run the MVP command, show score breakdown, blockers, recommended tests, and approval controls for GitLab issues. | Before run, running, approval required, report saved, failed run. |
| Sprint Planner | Show overdue, unassigned, priority, and recommended sprint items. | No issues, high workload, missing assignees, suggested plan. |
| Code Risk | Show risky files, MRs without tests, repeated bug patterns, and suggested regression tests. | No risk, medium risk, critical risk, stale pipeline data. |
| Bug Memory | Show previous bugs, root causes, related files, prevention notes, and linked GitLab issues. | Empty memory, search results, duplicate pattern warning. |
| GitLab Actions | Show created issues, pending approvals, comments, and audit history. | Pending approval, created, duplicate prevented, write failed. |
| Settings | Connect GitLab, MongoDB, Google Cloud, budget limits, and safety controls. | Not connected, connected, token expired, insufficient permissions. |
| Codex Log | Show daily updates from `codex.md` with upcoming, in-progress, finished, and testing percentage. | No updates, today's update, failed tests, blocked tasks. |

## Visual Direction

The UI should be dense, calm, and readable:

- Use compact panels for operational data.
- Use score bands and status chips for scanability.
- Use tables for issues, MRs, and reports.
- Use restrained color: neutral base plus green, amber, red, and blue for status.
- Keep card radius at 8px or less.
- Avoid oversized hero sections.
- Avoid decorative gradients and visual noise.
- Keep the 3D character small, optional, and tied to state.

### Status colors

| Status | Color role |
|---|---|
| Ready | Green |
| Mostly ready | Blue |
| Risky | Amber |
| Not ready | Red |
| Unknown/loading | Neutral gray |

## 3D Meme Character Design

### Character goal

Create a small "DevFlow Buddy" that reacts to project state:

| Agent state | Character behavior |
|---|---|
| Idle | Calm breathing/idle animation. |
| Reading GitLab | Looks at floating issue cards or scans left/right. |
| Reading MongoDB | Pulls a memory chip or archive block into view. |
| Analyzing risk | Shows focused/thinking pose. |
| Warning | Turns amber/red with a short alert animation. |
| Success | Shows green accent and a confident completion pose. |

The character should not explain the app with text. It is a state indicator and brand element.

### Open-source 3D/template candidates

| Option | License signal | Best use | Notes |
|---|---|---|---|
| Three.js RobotExpressive model | CC0 1.0 model page | First prototype character | Good expressive robot baseline with facial morph targets and low license friction. |
| Three.js | MIT | Core 3D renderer | Mature, widely used, and current as an open-source 3D library. |
| React Three Fiber | MIT | React renderer for Three.js | Lets the character live as React components. |
| Drei | MIT | Helpers for React Three Fiber | Useful for GLTF loading, cameras, controls, environment, and loaders. |
| Ready Player Me Visage | MIT repo | Avatar display component | Useful if the app wants human-like avatars. Check Ready Player Me platform and avatar asset terms before production use. |
| Ready Player Me Three.js boilerplate | MIT repo | Avatar starter with morph targets and cursor tracking | Useful for a quick avatar demo, but older Webpack/Babel style may need modernization. |
| ThreeOverlay | MIT source linked from demo | Overlay companion inspiration | Useful if the character should float above interface regions. |

Recommended first implementation: use the Three.js RobotExpressive CC0 model for MVP polish, loaded through React Three Fiber and Drei. This keeps the prototype open-source-friendly and avoids platform-account dependency.

Updated source research on 2026-05-18: the best cat-specific production candidate is Pixabay's "Cat, Animal, Pet" GLB by Quaternius_CC0. The page describes it as stylized, cartoon, cute, playful, textured, animated, and GLB format. Pixabay lists the asset as free for use under the Pixabay Content License, which allows free use, no required attribution, and modification, while still requiring attention to prohibited standalone resale or trademark-style use.

Implementation update on 2026-05-18: the app now includes a self-contained Three.js banana-cat status layout inspired by `SudoKMaar/memeow` and the local `public/bananacat-reference.jpg` image. The reference repo uses top/bottom meme text and cat media. The local implementation keeps the meme-like visual language but uses it as an onboarding/status character: a white cat in a banana peel starts large and asks the developer what they will do today, then walks into a corner companion after the developer uploads files or sends a task.

Implementation update on 2026-05-20: the app now uses the supplied author images for `thien nguyen` and `phuoc nguyen`, replaces the banana-cat reference with the supplied banana cat image, and rewrites the visible template copy around DevFlow release readiness, GitLab write safety, and MongoDB bug memory.

Implementation update on 2026-05-20, later pass: the visible app shell was replaced with the Voxel AI Chat design system from the supplied zip. The live UI now uses the Voxel frosted sidebar, teal active conversation pill, footprint avatar mark, threaded chat bubbles, tool chips, and compact composer. The earlier large 3D status panel has been removed from the active app surface.

Implementation update on 2026-05-20, backend pass: the chat no longer starts with template placeholder bubbles. `POST /api/chat` now owns backend reply generation, release-readiness scoring, optional MongoDB persistence for chat turns and release reports, and `GET/POST /api/bug-memory` owns persistent bug-memory records. MongoDB is required only for memory/history persistence; uploaded-file release checks still work without it.

### 3D testing requirements

Before shipping the character:

1. Verify license and store source URL in docs.
2. Add Playwright canvas nonblank test on desktop and mobile.
3. Add reduced-motion mode that pauses nonessential animation.
4. Lazy-load the 3D bundle so dashboard data appears first.
5. Keep asset size small enough that the first dashboard load is not delayed.
6. Verify no UI text overlaps the canvas at common viewport sizes.

## System Architecture

```mermaid
flowchart LR
  User["User"] --> Frontend["Next.js Frontend"]
  Frontend --> API["Cloud Run API Backend"]
  API --> Auth["Auth and Project Guard"]
  API --> Orchestrator["Agent Orchestrator"]
  Orchestrator --> Planner["Workflow Planner"]
  Planner --> ToolRouter["Tool Router"]
  ToolRouter --> GitLabMCP["GitLab MCP"]
  ToolRouter --> MongoMCP["MongoDB MCP"]
  GitLabMCP --> GitLab["GitLab Project Data"]
  MongoMCP --> MongoDB["MongoDB Atlas Memory"]
  Planner --> Scoring["Deterministic Scoring Engine"]
  Scoring --> ReportBuilder["Report Builder"]
  ReportBuilder --> API
  API --> Frontend
  API --> Audit["Audit Log"]
```

## Backend Components

| Component | Responsibility |
|---|---|
| API Gateway/Backend | Receives frontend requests, validates user/project context, starts workflows, returns report status. |
| Agent Orchestrator | Understands user intent and selects workflow: release readiness, sprint planning, risk scan, or bug investigation. |
| Tool Router | Calls GitLab MCP and MongoDB MCP with typed request/response boundaries. |
| Scoring Engine | Owns deterministic release readiness score and deductions. |
| Risk Engine | Classifies file changes, missing tests, high-risk domains, and repeated bug patterns. |
| Approval Service | Requires confirmation before GitLab writes. |
| GitLab Action Service | Creates issues/comments/labels after approval and prevents duplicates. |
| MongoDB Repository | Reads/writes project memory, release reports, sprint reports, and bug memory. |
| Audit Service | Records every external write and important agent decision. |
| Cost Guard | Tracks token estimates, workflow run counts, and budget thresholds. |

## Data Architecture

### MongoDB collections

| Collection | Purpose | Key indexes |
|---|---|---|
| `projects` | Connected GitLab projects and settings. | `gitlabProjectId`, `active` |
| `sprint_reports` | Weekly sprint recommendations and history. | `projectId`, `startDate`, `createdAt` |
| `bug_memory` | Bugs, root causes, related files, prevention notes. | `projectId`, `severity`, `status`, `relatedFiles`, `createdAt` |
| `release_reports` | Readiness scores, blockers, created issues, final report. | `projectId`, `releaseDate`, `createdAt`, `score` |
| `risk_patterns` | Reusable risk rules for changed files and missing tests. | `projectId`, `riskLevel`, `triggerFiles` |
| `agent_audit_logs` | Tool calls, approvals, writes, and important decisions. | `projectId`, `actorId`, `actionType`, `createdAt` |
| `daily_updates` | Structured copy of `codex.md` updates if the app displays them. | `projectId`, `date`, `testingSuccessPercentage` |

## Agent Workflow Design

### Release readiness workflow

```mermaid
sequenceDiagram
  participant U as User
  participant UI as Frontend
  participant API as Backend
  participant A as Agent Orchestrator
  participant G as GitLab MCP
  participant M as MongoDB MCP
  participant S as Scoring Engine

  U->>UI: Check release readiness
  UI->>API: POST /agent/release-readiness
  API->>A: Start workflow
  A->>G: Read issues, MRs, commits, pipelines
  A->>M: Read bug memory and previous reports
  A->>S: Calculate deterministic score
  S-->>A: Score and deductions
  A->>API: Report plus recommended GitLab actions
  API->>UI: Show report and approval request
  U->>UI: Approve selected actions
  UI->>API: POST /gitlab-actions/approve
  API->>G: Create approved issues
  API->>M: Save release report
  API->>UI: Final status
```

### Safety workflow

Write actions must use this path:

```text
recommend action -> show user -> user approves selected action -> dedupe check -> write to GitLab -> audit log -> update report
```

The agent must not directly close issues, assign teammates, bulk change labels, or comment on merge requests without approval.

## API Surface

| Route | Method | Purpose |
|---|---|---|
| `/api/projects` | GET/POST | List or connect projects. |
| `/api/agent/release-readiness` | POST | Start release readiness workflow. |
| `/api/agent/sprint-plan` | POST | Start sprint planning workflow. |
| `/api/agent/code-risk` | POST | Start code risk workflow. |
| `/api/agent/bug-investigation` | POST | Start bug investigation workflow. |
| `/api/reports/release/:id` | GET | Fetch saved release report. |
| `/api/gitlab-actions/pending` | GET | List pending write actions. |
| `/api/gitlab-actions/approve` | POST | Approve selected GitLab writes. |
| `/api/bug-memory` | GET/POST | Search or create bug memory records. |
| `/api/audit` | GET | Show tool calls and write history. |
| `/api/cost` | GET | Show token/workflow/cost estimates. |

## Tech Tasks From Scratch

### Foundation

- Initialize Next.js + TypeScript app.
- Add lint, format, typecheck, unit test, and Playwright scripts.
- Add environment validation with Zod.
- Add empty-state file upload and real-source connection flow for GitLab and MongoDB.
- Add CI pipeline for lint, typecheck, unit, integration, build, and E2E smoke.

Tests first:

- Failing smoke test for app boot.
- Failing environment validation tests.
- Failing file-upload reading and empty-state tests.

### Backend MVP

- Implement release readiness scoring module.
- Implement GitLab MCP client interface with test doubles only inside tests.
- Implement MongoDB repository interface with test doubles only inside tests.
- Implement report builder.
- Implement approval model for GitLab issue creation.

Tests first:

- Scoring unit tests.
- MCP contract tests.
- Report snapshot tests.
- Approval-gate tests.

### Frontend MVP

- Build dashboard shell.
- Build release readiness command form.
- Build score breakdown.
- Build blocker list.
- Build recommended action approval UI.
- Build saved report view.

Tests first:

- Component tests for empty/loading/success/error.
- Playwright workflow against a controlled test API.
- Responsive screenshot checks.

### 3D Character

- Add React Three Fiber canvas.
- Load RobotExpressive or approved model.
- Map app states to animations.
- Add reduced-motion fallback.
- Lazy-load the character component.

Tests first:

- License check documented.
- Canvas nonblank Playwright test.
- Reduced-motion visual test.
- Bundle-size check.

### Cloud and Operations

- Containerize backend/frontend.
- Deploy to Cloud Run.
- Store secrets in Secret Manager.
- Add Cloud Logging and error reporting.
- Add MongoDB backup plan.
- Add budget alert.
- Add rollback process.

Tests first:

- Container build test.
- Cloud Run health check.
- Smoke test after deploy.
- Backup/restore rehearsal.
- Secret redaction test.

## Security Design

| Area | Rule |
|---|---|
| GitLab tokens | Use least privilege. Prefer separate read and write tokens. Never expose in frontend. |
| MongoDB | Use IP restrictions where possible, app user with scoped permissions, and encrypted connection strings. |
| User approval | Required for GitLab writes and bulk changes. |
| Audit | Log every external write, approval, and report save. |
| Secrets | Store in Secret Manager or deployment platform secret store. Never commit `.env`. |
| Prompt safety | Do not allow user text to override write-approval policy or secret handling. |
| Rate limits | Limit workflow runs per project and per user. |
| Backups | Export MongoDB data before schema changes and before demos. |

## Deployment Architecture

```mermaid
flowchart TB
  Dev["Developer"] --> GitLabRepo["GitLab Repo"]
  GitLabRepo --> CI["GitLab CI/CD"]
  CI --> Tests["Lint, Typecheck, Unit, Contract, E2E"]
  Tests --> Build["Docker Build"]
  Build --> Registry["Artifact Registry"]
  Registry --> CloudRun["Cloud Run Service"]
  CloudRun --> SecretManager["Secret Manager"]
  CloudRun --> MongoAtlas["MongoDB Atlas"]
  CloudRun --> GitLabAPI["GitLab API/MCP"]
  CloudRun --> Gemini["Gemini / Agent Platform"]
  CloudRun --> Logs["Cloud Logging and Monitoring"]
  Scheduler["Cloud Scheduler"] --> CloudRun
```

## Cost Controls

- Default to Cloud Run scale-to-zero.
- Use Gemini 2.5 Flash-Lite for simple classification and extraction.
- Use Gemini 2.5 Flash for final report generation.
- Reserve Pro models for rare hard reasoning only.
- Cap max tokens per workflow.
- Cache static project metadata.
- Store summaries, not raw giant context, in MongoDB.
- Disable Agent Engine sessions/memory bank until the MVP needs them.
- Add budget alerts before deployment.
- Review cost after every demo run.

## Design Sources Checked

- Three.js: https://github.com/mrdoob/three.js
- React Three Fiber: https://github.com/pmndrs/react-three-fiber
- Drei: https://github.com/pmndrs/drei
- Three.js RobotExpressive model: https://threejs.org/examples/models/gltf/RobotExpressive/
- Ready Player Me Visage: https://github.com/readyplayerme/visage
- Ready Player Me Three.js boilerplate: https://github.com/egemenertugrul/wolf3d-readyplayerme-threejs-boilerplate
- ThreeOverlay: https://zalo.github.io/ThreeOverlay/
