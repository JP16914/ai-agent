# DevFlow Agent Planning

**Date**: 2026-05-18  
**Updated**: 2026-05-25  
**Source concept**: DevFlow Agent - Autonomous codebase analysis and issue creation

---

## Project Goal

DevFlow Agent is an **AI autonomous agent** that:

1. Reads project documentation and entire codebase
2. Analyzes code for problems (quality, tests, performance, security)
3. **Automatically creates** GitHub/GitLab issues for detected problems
4. Continuously monitors your project
5. **Automatically closes** issues when problems are fixed
6. Stores analysis history in MongoDB for trend detection

**Key principle**: The agent takes action autonomously. User approval is only required for destructive operations (issue deletion, code modification).

---

## MVP Success Criteria

### First Scenario: User Submits Project Link

**User action**:
```
"Analyze: https://github.com/my-team/my-app"
```

**Agent must complete** (autonomously, no user approval):

1. ✅ Fetch and read README.md and markdown documentation
2. ✅ Understand project goal and architecture from docs
3. ✅ Recursively crawl entire codebase (all code files)
4. ✅ Read GitHub Projects or GitLab Milestones (sprint board)
5. ✅ Identify code problems:
   - Code quality issues (optimization, anti-patterns, bad practices)
   - Test coverage gaps (untested or under-tested files)
   - Performance bottlenecks (slow algorithms, inefficient code)
   - Security vulnerabilities
6. ✅ Verify codebase/sprint alignment:
   - Are sprint issues related to actual code changes?
   - Are there orphaned issues in sprint with no code?
   - Are there hidden problems in code not tracked in sprint?
7. ✅ **Automatically create** 3-5 GitHub/GitLab issues with:
   - Clear title and description
   - File paths and line numbers
   - Severity level (critical, high, medium, low)
   - Recommended fix or workaround
8. ✅ Save analysis snapshot to MongoDB:
   - Codebase state (file count, complexity, test coverage %)
   - Issues found and created
   - Sprint board state
   - Timestamp
9. ✅ Return human-readable summary:
   ```
   "Analyzed: 150 files. Found: 3 optimization issues, 1 test gap, 1 performance issue.
    Created 5 GitHub issues. Analysis saved.
    Run again next week to detect fixes and find new problems."
   ```

MVP is successful when this workflow runs **end-to-end with zero user approvals**.

### Second Scenario: User Re-Submits Same Link (One Week Later)

**User action**:
```
"Analyze: https://github.com/my-team/my-app"
```

**Agent must**:

1. ✅ Re-read README and codebase (full refresh)
2. ✅ Compare current state vs. previous MongoDB snapshot
3. ✅ Detect which issues were fixed:
   - Compare old issue code against new codebase
   - If code no longer matches problem description, issue is fixed
4. ✅ **Automatically move fixed issues**:
   - Update GitHub/GitLab issue status from "To Do" → "Done/Resolved"
   - Add comment: "Fixed in commit: [hash]. Closed by DevFlow Agent."
   - Remove from sprint board (optional: archive instead)
5. ✅ Find new problems in new/modified code
6. ✅ **Automatically create** issues for new problems
7. ✅ Generate trend report:
   ```
   "Compared to 1 week ago:
    - 2 issues fixed and closed
    - 1 new optimization issue found
    - Test coverage: 65% → 68% ✅
    - Code complexity: stable
   ```

MVP is successful when users see their issues automatically fixed and closed as they push code.

---

## Core Features (MVP Scope)

| Feature | Owner | Test Plan | Required | Status |
|---|---|---|---|---|
| **Read Project README** | Backend | Markdown parsing tests, assertion tests | ✅ Yes | 🚧 Planned |
| **Crawl Full Codebase** | Backend | File recursion tests, size limit tests | ✅ Yes | 🚧 Planned |
| **Analyze Code Issues** | Backend | Issue detection unit tests, false-positive tests | ✅ Yes | 🚧 Planned |
| **Fetch GitHub/GitLab Data** | Backend | API contract tests, pagination tests | ✅ Yes | ✅ Done |
| **Read Sprint Board** | Backend | Milestone/project parsing tests | ✅ Yes | 🚧 Planned |
| **Verify Alignment** | Backend | Matching algorithm tests | ✅ Yes | 🚧 Planned |
| **Auto Create Issues** | Backend | Issue creation tests, dedup tests | ✅ Yes | 🚧 Planned |
| **Auto Update Issue Status** | Backend | Status detection tests, update tests | ✅ Yes | 🚧 Planned |
| **Continuous Monitoring** | Backend | Scheduler tests, comparison tests | ✅ Yes | 📋 Phase 2 |
| **MongoDB Persistence** | Backend | Schema validation, index tests | ✅ Yes | ✅ Done |
| **Trend Detection** | Backend | Trend calculation tests | ✅ Yes | 📋 Phase 2 |
| **Chat UI with Upload** | Frontend | Component tests, upload tests | ✅ Yes | ✅ Done |
| **Analysis Results Display** | Frontend | Report rendering tests | ⚠️ Nice | 🚧 Phase 3 |

---

## Approval Gates (When User Approval IS Required)

The agent operates autonomously for **reads and issue creation**. User approval is required for:

- ❌ Closing or deleting issues (user controls resolution)
- ❌ Modifying existing issues created by user
- ❌ Changing issue assignments or moving to other teams
- ❌ Bulk operations (closing 100+ issues at once)
- ❌ API token revocation or credential changes

---

## Testing Strategy

Every feature must have tests written **before** implementation.

### Test Layers

| Layer | Purpose | Examples |
|---|---|---|
| **Unit** | Verify deterministic logic without external services | File parsing, issue detection, status matching logic |
| **Contract** | Verify API responses are handled correctly | Mock GitHub/GitLab API responses, MongoDB schema |
| **Integration** | Verify real services work together | Real GitHub repo + real MongoDB (test environment) |
| **End-to-end** | Verify complete user workflow | "Submit link → Get results → See issues created" |
| **Security** | Verify tokens/secrets are protected | Token redaction, permission checks |
| **Performance** | Verify within cost/time budgets | Codebase size limits, analysis time caps |

### Codebase Analysis Test Matrix

| Scenario | Expected Behavior |
|---|---|
| 10 files, all tested, no issues | Score: 100%, no issues created |
| 50 files, 30% untested | Creates test-coverage issues for untested files |
| File with obvious optimization | Creates optimization issue with recommendation |
| Same problem detected twice | Dedup: only create issue once |
| Problem fixed in commit | Auto-detect fix, close issue, add comment |
| New problem introduced | Create new issue for new problem |
| 200+ files (large codebase) | Process incrementally, don't timeout |
| No README found | Create issue: "Add README.md for project documentation" |

---

## Implementation Phases

### Phase 0: Project Foundation ✅ DONE

**Goal**: Scaffold the project and prove basic functionality.

**Deliverables**:
- ✅ TypeScript/Next.js scaffold
- ✅ Dev, build, typecheck, lint, test scripts
- ✅ Environment validation
- ✅ File upload interface
- ✅ MongoDB connection
- ✅ Release readiness scoring engine
- ✅ GitHub/GitLab data fetching framework

**Done when**: App builds, tests pass, no errors on startup.

### Phase 1: MVP Backend 🚧 IN PROGRESS

**Goal**: Implement autonomous issue creation from codebase analysis.

**Deliverables**:
- 🚧 README/markdown parsing
- 🚧 Full codebase crawler (recursive file reading)
- 🚧 Code issue analyzer (quality, tests, performance, security)
- 🚧 Sprint board reader (GitHub Projects / GitLab Milestones)
- 🚧 Alignment verifier (codebase vs. sprint match)
- 🚧 Issue auto-creator (GitHub/GitLab API writes)
- 🚧 Issue deduplicator (prevent duplicate issues)
- 🚧 Codebase snapshot storage (MongoDB)

**Tests required before code**:
- Unit tests for each analyzer (issue detection)
- Contract tests for GitHub/GitLab API usage
- Integration test with sample project
- End-to-end test: submit link → get issues created

**Done when**: Can submit a project link and get 3-5 issues created automatically.

### Phase 2: Autonomous Monitoring 📋 PLANNED

**Goal**: Continuous monitoring and auto-status updates.

**Deliverables**:
- Scheduled analyzer (daily/weekly project re-check)
- State comparison engine (current vs. previous snapshot)
- Fix detection (match problem code against new commits)
- Status auto-updater (move issues to "Done" when fixed)
- Trend analyzer (code health over time)
- Trend reporter (email/dashboard with trends)

**Done when**: User submits link again, issues auto-close as problems are fixed.

### Phase 3: Frontend Polish 📋 PLANNED

**Goal**: Make results clear and actionable.

**Deliverables**:
- Analysis history timeline
- Code health trend dashboard
- Issue creation log with links
- Status update history
- Comparison view (week-over-week changes)

**Done when**: Users can see why issues were created and track progress.

### Phase 4: Cost Optimization & Deployment 📋 PLANNED

**Goal**: Prepare for production.

**Deliverables**:
- Cost guards and token budgets
- Container build and Cloud Run setup
- Secret management (Secret Manager)
- Monitoring and alerting
- Backup and restore tests
- Rollback procedures

---

## Cost Plan

Costs estimated for **1,000 project analyses per month** (avg. 50 files each).

### Pricing Reference (checked 2026-05-25)

| Service | Unit | Rate | Est. Monthly |
|---|---|---|---|
| **Model API (Gemini)** | 1M input tokens | $0.075 | $10–$20 |
| | 1M output tokens | $0.30 | $5–$10 |
| **Cloud Run** | CPU-seconds | $0.000024/sec | $2–$5 |
| | Memory | $0.0000025/GiB-sec | $1–$2 |
| **MongoDB Atlas** | Flex (pay-as-you-go) | $0.011/hour | $8–$30 |
| **GitHub/GitLab** | Free tier | $0 | $0 |
| **Logging & Monitoring** | Cloud Logging | $0.50/GB | $3–$5 |
| | Error Reporting | Free | $0 |
| **Total (MVP)** | | | **$30–$75/month** |

### Budget Controls

To stay within $30–$60/month budget:

1. **Model optimization**: Use deterministic code for issue detection, LLM only for summaries
2. **Batch operations**: Analyze 10–50 files per request (don't analyze 1 file at a time)
3. **Cache results**: Store codebase analysis for 24 hours before re-analyzing
4. **Scale-to-zero**: Cloud Run instances shut down when not processing
5. **Limit monitoring**: Daily checks, not per-commit checks initially
6. **MongoDB**: Use M0 free tier or Flex ($8–$10/month)

---

## Risk Register

| Risk | Impact | Mitigation |
|---|---|---|
| Agent creates low-quality issues | Team distrust | Implement review: manually verify first 10 issues before auto-create |
| Agent duplicates same issue repeatedly | Spam | Deduplication: check existing GitHub/GitLab issues before creating |
| Analysis takes too long (>5 min) | Poor UX | Timeouts: kill analysis if > 300 files or > 5 minutes elapsed |
| Cost spikes on large repos | Budget overrun | File limit: skip analysis if > 500 files, suggest archive/split |
| Auto-close fixes wrong issue | Broken sprint | Review: Manual approval for status updates in Phase 2, not Phase 1 MVP |
| GitHub/GitLab API rate limits | Analysis fails | Implement backoff: retry with exponential delay on 429 errors |
| MongoDB runs out of space | Data loss | Set cleanup: delete snapshots older than 90 days |

---

## Feature Priorities

### Must Have (MVP)

1. Read README and understand project
2. Crawl entire codebase
3. Analyze code for issues
4. Automatically create GitHub/GitLab issues
5. Store analysis history

### Should Have (Phase 2)

6. Continuously monitor and re-analyze
7. Auto-detect fixed issues and close them
8. Trend detection and reporting
9. Codebase/sprint alignment checking

### Nice to Have (Phase 3+)

10. Email alerts for new issues
11. Slack integration
12. Analytics dashboard
13. Team collaboration features

---

## Success Metrics

By end of Phase 1 (MVP):
- ✅ Submit project link → get 3–5 relevant issues created automatically
- ✅ 0 user approvals needed for issue creation
- ✅ Issues have correct file paths and actionable recommendations
- ✅ Analysis completes in < 2 minutes for typical project (100 files)
- ✅ Cost stays under $10 per analysis

By end of Phase 2 (Monitoring):
- ✅ Issues auto-close when fixes detected
- ✅ Trend reports show code health improving over time
- ✅ False positive rate < 5%

---

## Definition of Done

A feature is **complete** when:

1. ✅ Goal is written and approved
2. ✅ Test plan is written **before** code
3. ✅ Implementation passes all tests
4. ✅ Security review completed (tokens, permissions)
5. ✅ Cost impact documented
6. ✅ Documentation updated
7. ✅ Deployed to staging and verified
8. ✅ Daily log updated with results
