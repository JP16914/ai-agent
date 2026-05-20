# DevFlow Agent Planning

Date: 2026-05-18

Source concept: `C:\Users\thien\Downloads\devflow_agent_ai_project_concept.md`

## Goal

DevFlow Agent is an AI sprint, code-risk, bug-memory, and release-readiness manager for small engineering teams. The MVP must prove that the agent moves beyond chat by reading real GitLab project data, using MongoDB project memory, calculating release risk, creating approved GitLab action items, and saving a release report.

The planning rule for this project is simple: every feature gets a test plan before code is written. If a function cannot be tested, it is not ready to build.

## Product Rules

1. Build the release-readiness workflow first because it demonstrates the strongest multi-step agent behavior.
2. Keep the user in control before writes to GitLab, especially issue creation, comments, assignments, label changes, and bulk updates.
3. Store durable project memory in MongoDB so the agent can compare today's risk against previous bugs and release reports.
4. Treat GitLab as the live project source of truth and MongoDB as the long-term memory layer.
5. Make cost visible before deployment, and set budget alerts before the first public demo.
6. Do not add frontend decoration unless it helps the team understand sprint status, risk, blockers, or release readiness.

## MVP Success Criteria

The first successful demo is:

```text
User asks: "Are we ready for release this Friday?"

Agent:
1. Reads GitLab issues, merge requests, commits, and pipeline status.
2. Reads MongoDB bug memory and prior release reports.
3. Detects release blockers and repeated bug patterns.
4. Calculates a release readiness score.
5. Asks approval before creating GitLab tasks.
6. Creates 2-3 missing GitLab issues after approval.
7. Saves the release report to MongoDB.
8. Returns a clear summary with score, blockers, created tasks, and next steps.
```

MVP is successful when the above workflow passes end-to-end tests in a seeded demo project and produces the same score from the same input data on repeated runs.

## Function Planning

| Function | Goal | Test before coding | Rule and goal match | Deployment cost notes |
|---|---|---|---|---|
| Agent Orchestrator | Convert a user goal into a safe multi-step plan and route work to the right tools. | Golden prompt tests for release, sprint, code-risk, and bug-investigation intents. Mock tool-call tests to confirm read actions happen before write actions. | Matches multi-step mission and keeps the user in control. | Gemini/Agent Platform token cost. Agent Engine runtime may be free at small scale, then billed by vCPU/RAM, sessions, and memory events. |
| GitLab MCP Connector | Read issues, merge requests, commits, pipelines, labels, assignees, and due dates. Create or update GitLab records only after approval. | Contract tests with recorded GitLab responses. Permission tests for read-only token and write token. Idempotency tests so duplicate issues are not created. | Matches partner MCP requirement and "beyond chat" requirement. | GitLab Free is enough for a student demo if storage/users stay inside limits. Paid tiers may be needed for larger private teams or advanced governance. |
| MongoDB Memory Layer | Store projects, sprint reports, bug memory, release reports, risk patterns, and daily summaries. | Schema validation tests, index tests, duplicate bug-pattern tests, and migration tests. | Matches persistent memory goal and repeated-bug prevention. | MongoDB Atlas M0 is free for demo. Flex or M10 should be planned for production. |
| Release Readiness Checker | Produce 0-100 readiness score, status label, blockers, and recommended actions. | Unit tests for each scoring deduction. Snapshot tests for full report output. Edge tests for missing pipeline, no issues, no previous bugs, and conflicting due dates. | This is the main MVP function and strongest demo. | Mostly model tokens plus database reads. Use deterministic scoring in code to reduce LLM cost. |
| Code Risk Detector | Identify risky changed files, missing tests, repeated bug patterns, and review needs. | File-path classifier tests, MR-without-tests tests, repeated-bug matching tests, and false-positive tests. | Supports QA assistant goal and release safety. | Keep risk detection rule-based first; call Gemini only for explanation and prioritization. |
| Sprint Planner | Group open work by priority, overdue status, assignment, team capacity, and prior velocity. | Tests for overdue detection, unassigned detection, velocity cap calculation, and sprint recommendation ordering. | Supports project manager goal for small teams. | Low model cost if grouping is deterministic and summary is LLM-generated. |
| Bug Memory System | Save bug root causes and use them to warn about repeated mistakes. | CRUD tests, severity validation, related-file matching, and regression-link tests. | Matches long-term memory requirement. | MongoDB storage grows slowly. Add TTL only for low-value raw logs, not curated bug memory. |
| GitLab Action Writer | Create issues, comments, labels, and assignments with approval and deduplication. | Approval-gate tests, idempotency tests, duplicate title tests, rollback/undo note tests, and audit log tests. | Matches "performs real tasks" while respecting safety rules. | GitLab API usage usually no direct cost, but CI minutes/storage can cost money if workflows trigger pipelines. |
| Frontend Dashboard | Let users see release score, sprint plan, blockers, GitLab actions, bug memory, and settings. | Component tests, accessibility checks, Playwright flows, responsive layout screenshots, and empty/error/loading states. | Makes the demo understandable to judges and useful to teams. | Static Next.js pages can be served cheaply; Cloud Run or Vercel-style hosting should remain low cost for demo traffic. |
| 3D Meme Character | Add a small expressive character that reacts to risk states without distracting from the engineering workflow. | Visual smoke tests, reduced-motion tests, canvas nonblank checks, performance budget tests, and license verification. | Supports frontend identity while staying product-relevant. | Three.js runs client-side. Cost is mainly bundle size and asset bandwidth/CDN. |
| CI/CD and Deployment | Build, test, scan, containerize, deploy, monitor, and back up the app safely. | Pipeline tests for lint, typecheck, unit, integration, container build, smoke test, and rollback. | Matches the full-stack production goal. | Cloud Build, Artifact Registry, Cloud Run, logging, and monitoring can add cost beyond free tiers. |

## Testing Strategy

Testing must be planned before implementation. Each issue or task should include:

```text
Feature:
Expected behavior:
Unit tests:
Contract tests:
Integration tests:
E2E tests:
Security tests:
Performance/cost tests:
Acceptance criteria:
```

### Required Test Layers

| Layer | Purpose | MVP examples |
|---|---|---|
| Unit | Verify deterministic logic without external services. | Scoring deductions, due-date math, file-risk classifier, schema validators. |
| Contract | Prove the app uses GitLab MCP and MongoDB MCP consistently. | Mocked GitLab issue/MR/pipeline responses and MongoDB inserts. |
| Integration | Prove real services work in a sandbox. | Developer-provided sample files plus connected GitLab/MongoDB sandbox services. |
| End-to-end | Prove a user can complete the core workflow. | "Ready for release Friday" command creates an approved report and tasks. |
| Security | Prove secrets and write actions are controlled. | Token redaction, role checks, approval gates, audit logs. |
| Cost/performance | Prove the app can run inside demo budget. | Token budget tests, request-duration checks, Cloud Run memory/CPU profile. |

### Release Readiness Test Matrix

| Scenario | Expected score behavior |
|---|---|
| No blockers, reviewed MRs, passing pipeline, tests updated, checklist complete | 90-100, `ready` |
| One critical issue open | subtract 20, blocker listed |
| Failed pipeline | subtract 10 per failed pipeline signal |
| Unreviewed MR | subtract 10 per unreviewed MR |
| Risky files changed without tests | subtract 10 and suggest regression tests |
| Overdue issue | subtract 5 per issue |
| Missing rollback checklist | subtract 10 |
| Outdated deployment docs | subtract 5 |

## Cost Plan

Costs must be reviewed again before deployment because cloud pricing can change.

### Current pricing signals checked on 2026-05-18

| Service | Current planning note |
|---|---|
| Cloud Run | Request-based services include a monthly free tier of 180,000 vCPU-seconds, 360,000 GiB-seconds, and 2 million requests in Tier 1 pricing regions. Past that, active CPU is listed at $0.000024 per vCPU-second, active memory at $0.0000025 per GiB-second, and requests at $0.40 per million. |
| Vertex AI Agent Engine | Runtime has a monthly free tier of 50 vCPU-hours and 100 GiB-hours. After that, runtime is $0.0864 per vCPU-hour and $0.009 per GiB-hour. Sessions are $0.25 per 1,000 stored events. Memory Bank is $0.25 per 1,000 memories stored per month and $0.50 per 1,000 memories returned, with the first 1,000 returned memories free. |
| Gemini 2.5 Flash on Agent Platform | Standard pricing lists text/image/video input at $0.30 per 1M tokens and text output at $2.50 per 1M tokens. Flash-Lite is cheaper at $0.10 input and $0.40 output per 1M tokens. Pro is much more expensive and should be reserved for hard reasoning. |
| MongoDB Atlas | M0 is free forever with 512 MB storage. Flex starts at $0.011/hour and can run roughly $8-$30/month. Dedicated M10 starts around $0.08/hour or $56.94/month. |
| GitLab | GitLab.com Free has project storage limits and a 5-user private top-level group limit. Extra storage is listed at $5/month per 10 GiB, billed annually. |

### Demo budget target

For a classroom or hackathon demo, target $0-$10/month:

1. MongoDB Atlas M0.
2. Cloud Run request-based service inside free tier.
3. Gemini 2.5 Flash-Lite for classification and Gemini 2.5 Flash only for final summaries.
4. No always-on minimum Cloud Run instances.
5. No Agent Engine sessions or memory bank unless needed for the demo.
6. GitLab Free project with seeded demo data.

### MVP production estimate

Assumption: 1,000 workflow runs/month, each using about 30K input tokens and 3K output tokens on Gemini 2.5 Flash.

| Item | Rough monthly estimate |
|---|---:|
| Gemini 2.5 Flash tokens | about $16.50 |
| Cloud Run API/backend | about $0-$5 at low traffic |
| MongoDB Atlas Flex | about $8-$30 |
| GitLab | $0 if free tier is enough |
| Logging/Artifact Registry/Cloud Build buffer | about $5-$20 |
| Total planning range | about $30-$75/month |

This estimate excludes heavy Agent Engine sessions/memory usage. At scale, session and memory events can dominate cost, so retention and retrieval limits are required before production.

## Implementation Phases

### Phase 0: Project Setup

Goal: create the repo, environment, baseline CI, local dev setup, and test harness.

Testing before coding:

1. Verify `npm test`, `npm run lint`, and `npm run typecheck` exist before business logic lands.
2. Add an empty-state project review UI that waits for real uploaded files or connected services.
3. Add secret scanning and environment validation.

Done when the empty app can build, test, and run locally.

### Phase 1: MVP Backend

Goal: implement release readiness from developer-provided files and connected GitLab/MongoDB data.

Testing before coding:

1. Unit tests for scoring.
2. Contract tests for MCP tool response shapes.
3. Integration test with seeded project data.
4. Snapshot test for final report.

Done when the release command produces deterministic score, blockers, and recommended GitLab issues.

### Phase 2: Safe GitLab Writes

Goal: create approved GitLab issues and audit all write actions.

Testing before coding:

1. Approval-gate tests.
2. Duplicate issue prevention.
3. Permission failure handling.
4. Audit log persistence.

Done when no write action can happen without explicit user approval.

### Phase 3: Frontend Demo UI

Goal: build the dashboard, release report, action list, bug memory view, and settings.

Testing before coding:

1. Component tests for all states.
2. Playwright E2E for the release-readiness flow.
3. Responsive screenshot checks.
4. Accessibility checks for keyboard and screen reader basics.

Done when a judge can understand before/after state without reading logs.

### Phase 4: 3D Character and Polish

Goal: add a lightweight open-source 3D character that reflects agent status.

Testing before coding:

1. License check for the model and code.
2. Canvas nonblank test.
3. Reduced-motion fallback.
4. Bundle-size budget.
5. Mobile performance check.

Done when the character improves clarity without slowing the app or distracting from task work.

### Phase 5: Deployment and Demo Prep

Goal: deploy to Google Cloud, seed demo data, verify cost controls, and prepare the script.

Testing before coding:

1. Container build test.
2. Cloud Run smoke test.
3. Rollback test.
4. Backup/restore test for MongoDB data.
5. Budget alert and log redaction test.

Done when the deployed demo can run twice with the same result and no secret leakage.

## Risk Register

| Risk | Impact | Mitigation |
|---|---|---|
| Agent creates too many GitLab issues | Team trust loss | Approval gates, max issue count, dedupe, audit logs. |
| LLM gives inconsistent scores | Demo confusion | Deterministic scoring in backend; LLM only explains. |
| Cloud cost spikes | Budget damage | Use Flash-Lite/Flash, token caps, Cloud Run scale-to-zero, budget alerts. |
| MongoDB memory becomes noisy | Bad recommendations | Curated bug memory schema, severity labels, review workflow. |
| GitLab permissions are too broad | Security risk | Separate read and write tokens, least privilege, secret rotation. |
| Frontend 3D asset distracts or slows app | Poor UX | Keep character small, optional, lazy-loaded, reduced-motion compatible. |
| Demo depends on live flaky services | Demo failure | Approved sample project data, replay mode, sandbox backup data. |

## Sources Checked

- Cloud Run pricing: https://cloud.google.com/run/pricing
- Vertex AI / Agent Engine pricing: https://cloud.google.com/vertex-ai/pricing
- Agent Platform Gemini pricing: https://cloud.google.com/gemini-enterprise-agent-platform/generative-ai/pricing
- Gemini Developer API pricing: https://ai.google.dev/gemini-api/docs/pricing
- MongoDB Atlas pricing: https://www.mongodb.com/pricing
- GitLab pricing: https://about.gitlab.com/pricing/
- Three.js repository/license: https://github.com/mrdoob/three.js
- React Three Fiber repository/license: https://github.com/pmndrs/react-three-fiber
- Drei repository/license: https://github.com/pmndrs/drei
- Ready Player Me Visage: https://github.com/readyplayerme/visage
- Three.js RobotExpressive model: https://threejs.org/examples/models/gltf/RobotExpressive/
- Ready Player Me Three.js boilerplate: https://github.com/egemenertugrul/wolf3d-readyplayerme-threejs-boilerplate
- ThreeOverlay template: https://zalo.github.io/ThreeOverlay/
