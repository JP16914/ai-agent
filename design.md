# DevFlow Agent Design

**Date**: 2026-05-18  
**Updated**: 2026-05-25

---

## Design Principles

1. **Autonomous First**: Agent makes decisions and takes actions without waiting for approval
2. **Documentation-Driven**: Always read README and docs before analyzing code
3. **Deterministic Analysis**: Use rule-based code analysis, LLM for explanation only
4. **Clear Intent**: User understands why each issue was created
5. **Safe by Default**: Approval gates only for destructive operations
6. **Transparent**: All decisions logged to MongoDB with full audit trail

---

## System Architecture

```mermaid
flowchart LR
  User["User"] -->|"Submit project link"| Frontend["Next.js Frontend"]
  Frontend -->|"POST /api/analyze"| Backend["API Backend"]
  
  Backend -->|"1. Read docs"| DocReader["Documentation Reader"]
  Backend -->|"2. Crawl code"| CodeCrawler["Codebase Crawler"]
  Backend -->|"3. Analyze"| Analyzer["Code Analyzer"]
  Backend -->|"4. Fetch board"| BoardReader["Sprint Board Reader"]
  Backend -->|"5. Verify"| Verifier["Alignment Verifier"]
  Backend -->|"6. Create issues"| IssueCreator["Issue Auto-Creator"]
  
  DocReader -->|"Read README.md"| GitHub["GitHub/GitLab API"]
  CodeCrawler -->|"Fetch files"| GitHub
  BoardReader -->|"Read issues/MRs"| GitHub
  IssueCreator -->|"Create issues"| GitHub
  
  Backend -->|"Save snapshot"| MongoDB["MongoDB"]
  IssueCreator -->|"Log audit"| MongoDB
  
  Backend -->|"Return results"| Frontend
  Frontend -->|"Display summary"| User
```

---

## Workflow Sequence (MVP Phase 1)

```mermaid
sequenceDiagram
  participant User
  participant Frontend
  participant Backend
  participant DocReader
  participant CodeCrawler
  participant Analyzer
  participant BoardReader
  participant IssueCreator
  participant GitHub
  participant MongoDB

  User->>Frontend: Submit project link
  Frontend->>Backend: POST /api/analyze { url, token }
  
  Backend->>DocReader: Read README.md
  DocReader->>GitHub: Fetch README content
  GitHub-->>DocReader: README text
  DocReader-->>Backend: Parsed: goal, tech stack, team
  
  Backend->>CodeCrawler: Crawl full codebase
  CodeCrawler->>GitHub: List all files recursively
  GitHub-->>CodeCrawler: [file paths]
  CodeCrawler->>GitHub: Read each code file
  GitHub-->>CodeCrawler: [file contents]
  CodeCrawler-->>Backend: Codebase snapshot
  
  Backend->>Analyzer: Analyze for issues
  Analyzer->>Analyzer: Detect test gaps
  Analyzer->>Analyzer: Find optimizations
  Analyzer->>Analyzer: Check security
  Analyzer-->>Backend: [Issues: {file, type, severity, suggestion}]
  
  Backend->>BoardReader: Read sprint board
  BoardReader->>GitHub: Fetch issues/PRs/milestones
  GitHub-->>BoardReader: [board data]
  BoardReader-->>Backend: Parsed sprint board
  
  Backend->>Verifier: Verify codebase/sprint alignment
  Verifier->>Verifier: Match issue topics to code
  Verifier-->>Backend: Alignment report
  
  Backend->>IssueCreator: Create issues (auto)
  loop For each detected issue
    IssueCreator->>GitHub: Create issue (title, description, file, line)
    GitHub-->>IssueCreator: Issue created (ID, URL)
  end
  IssueCreator-->>Backend: [Created issue IDs and URLs]
  
  Backend->>MongoDB: Save analysis snapshot
  MongoDB-->>Backend: Snapshot saved
  
  Backend->>MongoDB: Save audit log
  MongoDB-->>Backend: Audit logged
  
  Backend-->>Frontend: { issues_created: 5, links: [...], summary: "..." }
  Frontend-->>User: Display results
```

---

## Autonomous Monitoring Loop (Phase 2)

```mermaid
sequenceDiagram
  participant Scheduler
  participant Backend
  participant GitHub
  participant MongoDB
  participant CodeCrawler
  participant Analyzer
  participant Comparator
  participant IssueUpdater

  Scheduler->>Backend: Trigger daily analysis
  
  Backend->>CodeCrawler: Crawl full codebase (current)
  CodeCrawler->>GitHub: Fetch all files
  GitHub-->>CodeCrawler: [current files]
  CodeCrawler-->>Backend: Current snapshot
  
  Backend->>MongoDB: Load previous snapshot
  MongoDB-->>Backend: Previous snapshot
  
  Backend->>Comparator: Compare current vs. previous
  Comparator->>Comparator: Identify changes
  Comparator->>Comparator: Match old issues to new code
  Comparator-->>Backend: Changes and fix detections
  
  loop For each fixed issue
    Backend->>IssueUpdater: Auto-update issue status
    IssueUpdater->>GitHub: Update issue: status=Done
    GitHub-->>IssueUpdater: Issue updated
    IssueUpdater->>GitHub: Add comment: "Fixed in commit..."
    GitHub-->>IssueUpdater: Comment added
  end
  
  Backend->>Analyzer: Analyze new/changed code
  Analyzer-->>Backend: [New issues found]
  
  loop For each new issue
    Backend->>GitHub: Create issue (auto)
    GitHub-->>Backend: Issue created
  end
  
  Backend->>MongoDB: Save new snapshot
  MongoDB-->>Backend: Saved
  
  Backend->>MongoDB: Generate trend report
  MongoDB-->>Backend: Trends: code health improving/declining
```

---

## Core Components

### 1. Documentation Reader

**Purpose**: Understand project goal and context.

**Inputs**:
- GitHub/GitLab project URL
- Read token

**Process**:
1. Fetch README.md, ARCHITECTURE.md, docs/**/*.md
2. Parse markdown to extract:
   - Project goal and mission
   - Tech stack and dependencies
   - Team structure
   - Deployment information
   - Known issues or TODOs

**Outputs**:
```json
{
  "projectGoal": "A task management app for small teams",
  "techStack": ["Node.js", "React", "PostgreSQL"],
  "deploymentInfo": "Docker + Kubernetes",
  "knowIssues": ["Performance on large datasets"]
}
```

**Tests**:
- Parse README successfully
- Extract goal/tech stack/team
- Handle missing docs gracefully
- Handle large docs (10MB+)

---

### 2. Codebase Crawler

**Purpose**: Recursively read all code files.

**Inputs**:
- GitHub/GitLab project URL
- Read token
- File limit (default: 500 files)

**Process**:
1. Fetch file tree recursively
2. Filter by code extensions: `.ts`, `.tsx`, `.js`, `.jsx`, `.py`, `.go`, etc.
3. Skip binary files, node_modules, `.git`, build artifacts
4. Read each file content
5. Build codebase snapshot:
   - Total files
   - Total lines of code
   - File structure
   - Dependency graph (optional)

**Outputs**:
```json
{
  "filesAnalyzed": 145,
  "totalLinesOfCode": 32450,
  "files": [
    {
      "path": "src/components/Button.tsx",
      "lines": 142,
      "language": "typescript",
      "content": "..."
    }
  ],
  "complexity": "medium",
  "testCoverage": "65%"
}
```

**Tests**:
- Crawl 50-file project successfully
- Handle 500+ file projects (stop/warn)
- Skip binary and dependency files
- Preserve file order and content
- Handle API rate limits

---

### 3. Code Analyzer

**Purpose**: Detect issues in code.

**Inputs**:
- Codebase snapshot from crawler
- Project goal from doc reader

**Issues Detected**:

| Issue Type | Description | Example | Severity |
|---|---|---|---|
| **Test Gap** | Code file with no corresponding test | `src/utils.ts` has no `src/utils.test.ts` | Medium |
| **Low Test Ratio** | File is mostly untested | Only 10% of file has test coverage | Medium |
| **Security Issue** | Known vulnerable pattern | Hardcoded API key in code | High |
| **Optimization** | Inefficient algorithm or pattern | O(n²) algorithm that could be O(n log n) | Low |
| **Anti-pattern** | Code style/design issue | Deep nesting (>4 levels) | Low |
| **Complex Function** | Function too long or complex | 500+ line function | Medium |
| **Missing Documentation** | No comments on complex logic | Complex regex without explanation | Low |
| **Dependency Issue** | Outdated or vulnerable dependency | Known CVE in npm package | High |
| **Dead Code** | Unused variables, imports, functions | Import never used | Low |
| **Code Smell** | General quality issue | Duplicate code blocks | Low |

**Outputs**:
```json
{
  "issues": [
    {
      "id": "issue_001",
      "type": "test_gap",
      "file": "src/api/handlers.ts",
      "line": 1,
      "severity": "medium",
      "title": "Missing tests for api/handlers.ts",
      "description": "No test file found. Add src/api/handlers.test.ts",
      "suggestion": "Create test file covering main export functions",
      "relatedFiles": ["src/api/handlers.ts"]
    }
  ]
}
```

**Tests**:
- Unit test each issue detector
- Test false positives (should be < 5%)
- Test on real open-source projects
- Verify severity classifications
- Handle large files (10K+ lines)

---

### 4. Sprint Board Reader

**Purpose**: Read GitHub Projects / GitLab Milestones.

**Inputs**:
- GitHub/GitLab project URL
- Read token

**Process**:
1. Fetch all open/in-progress/closed issues
2. Fetch all merge requests
3. Fetch milestone/project board state
4. Extract:
   - Issue titles, descriptions, labels
   - Assigned team members
   - Due dates
   - Related files (from PR descriptions)
   - Milestone grouping

**Outputs**:
```json
{
  "milestones": [
    {
      "name": "v1.0 Release",
      "dueDate": "2026-06-01",
      "issues": [
        {
          "id": "123",
          "title": "Add user authentication",
          "state": "in_progress",
          "assignee": "alice"
        }
      ]
    }
  ]
}
```

**Tests**:
- Read GitHub Projects
- Read GitLab Milestones
- Handle large boards (100+ issues)
- Parse due dates correctly
- Handle filtering by status

---

### 5. Alignment Verifier

**Purpose**: Check if codebase and sprint board match.

**Inputs**:
- Codebase snapshot
- Sprint board data
- Project goal

**Checks**:

| Check | Question |
|---|---|
| **Topic Match** | Do sprint issue topics match actual code files being changed? |
| **Orphaned Issues** | Are there issues in sprint that don't have corresponding code changes? |
| **Hidden Work** | Is there code work not tracked in sprint? |
| **Abandoned Areas** | Are there code files not mentioned in sprint? |
| **Stale Issues** | Are there issues in sprint overdue or never started? |

**Outputs**:
```json
{
  "alignment": "partial",
  "score": 75,
  "findings": [
    {
      "type": "orphaned_issue",
      "issue": "Add dark mode",
      "problem": "No code changes found for dark mode work"
    }
  ]
}
```

**Tests**:
- Detect orphaned issues
- Detect untracked code work
- Calculate alignment percentage
- Handle multi-issue features

---

### 6. Issue Auto-Creator

**Purpose**: Create GitHub/GitLab issues automatically.

**Inputs**:
- Detected issues from analyzer
- Project goal from doc reader
- GitHub/GitLab URL and write token

**Process**:
1. Deduplication:
   - Check if issue already exists (by title similarity)
   - If exists, skip creation
2. For each issue:
   - Create GitHub/GitLab issue with:
     - Title (auto-generated or from analyzer)
     - Description (include file, line, why, how to fix)
     - Labels (test-gap, security, optimization, etc.)
     - Priority (based on severity)
3. Store created issue IDs in MongoDB

**Issue Template**:
```markdown
## Problem
Test coverage gap in {file}

## Details
- **File**: src/api/handlers.ts
- **Type**: Missing tests
- **Severity**: Medium

## Why This Matters
Untested code has higher bug risk.

## Suggested Fix
Create src/api/handlers.test.ts with tests for:
- GET /api/user endpoint
- POST /api/login endpoint
- Error handling for invalid requests

## Related
- Codebase analyzed at: 2026-05-25
- DevFlow Agent auto-created this issue
```

**Tests**:
- Create issue successfully
- Dedup existing issues (don't duplicate)
- Attach correct labels
- Format description clearly
- Handle API rate limits

---

## API Surface

### Frontend Routes

| Route | Method | Purpose |
|---|---|---|
| `/` | GET | Chat UI (upload files, send messages) |

### Backend Routes

| Route | Method | Purpose | Auth |
|---|---|---|---|
| **Project Analysis** | | | |
| `/api/analyze` | POST | Submit project link and analyze | ✅ Required |
| `/api/analysis/:id` | GET | Get analysis results | ✅ Required |
| `/api/analysis/history` | GET | Get past analyses | ✅ Required |
| **Issues** | | | |
| `/api/issues/auto-created` | GET | List auto-created issues | ✅ Required |
| `/api/issues/auto-created/:id` | DELETE | Remove/ignore an auto-created issue | ✅ Required |
| **Monitoring** | | | |
| `/api/monitoring/schedule` | POST | Set up continuous monitoring | ✅ Required |
| `/api/monitoring/schedule/:id` | DELETE | Stop monitoring a project | ✅ Required |
| **Trends** | | | |
| `/api/trends/:projectId` | GET | Get code health trends | ✅ Required |

### Request/Response Examples

**POST /api/analyze**
```json
Request:
{
  "projectUrl": "https://github.com/my-team/my-app",
  "platform": "github",
  "token": "ghp_xxxxx"
}

Response:
{
  "analysisId": "analysis_1234",
  "status": "completed",
  "issuesCreated": 5,
  "issueLinks": [
    "https://github.com/my-team/my-app/issues/42",
    "https://github.com/my-team/my-app/issues/43"
  ],
  "summary": "Found 3 test gaps, 1 optimization, 1 security issue",
  "timestamp": "2026-05-25T10:30:00Z"
}
```

---

## MongoDB Schema

### Collections

```javascript
// projects
{
  projectId: "github_my-team_my-app",
  platform: "github",
  url: "https://github.com/my-team/my-app",
  readToken: "<encrypted>",
  writeToken: "<encrypted>",
  lastAnalyzed: "2026-05-25T10:30:00Z",
  monitoringEnabled: true,
  monitoringSchedule: "daily",
  createdAt: "2026-05-20T00:00:00Z"
}

// analysis_snapshots
{
  projectId: "github_my-team_my-app",
  analysisId: "analysis_1234",
  timestamp: "2026-05-25T10:30:00Z",
  filesAnalyzed: 145,
  linesOfCode: 32450,
  testCoverage: "65%",
  issues: [
    {
      id: "issue_001",
      type: "test_gap",
      file: "src/api/handlers.ts",
      severity: "medium",
      created: true,
      createdIssueId: "github_42"
    }
  ]
}

// auto_created_issues
{
  projectId: "github_my-team_my-app",
  analysisId: "analysis_1234",
  issueId: "github_42",
  platformIssueId: "42",
  url: "https://github.com/my-team/my-app/issues/42",
  title: "Missing tests for api/handlers.ts",
  createdAt: "2026-05-25T10:30:00Z",
  status: "open" // open, fixed, closed
}

// issue_status_updates
{
  projectId: "github_my-team_my-app",
  issueId: "github_42",
  previousStatus: "open",
  newStatus: "fixed",
  detectedAt: "2026-06-01T09:00:00Z",
  commitHash: "abc123def456",
  reason: "Code no longer matches issue description"
}

// audit_logs
{
  projectId: "github_my-team_my-app",
  action: "issue_created",
  timestamp: "2026-05-25T10:30:00Z",
  details: { issueId: "42", title: "..." }
}
```

---

## Security Model

| Area | Rule |
|---|---|
| **Tokens** | Store read and write tokens encrypted in MongoDB. Never log or expose in frontend. |
| **Approvals** | Automatic for issue creation (MVP). Manual approval for issue deletion/bulk operations. |
| **Audit** | Every action logged: who, what, when, why. Stored in MongoDB. |
| **Rate Limits** | Max 100 analyses per project per day. Prevent abuse. |
| **Error Handling** | Never expose token in error messages. Log full errors to MongoDB (encrypted). |
| **Data Retention** | Delete token hashes after 1 year. Keep analysis history forever. |

---

## Performance Targets

| Metric | Target | Notes |
|---|---|---|
| **Analysis Time** | < 2 min | For typical project (100 files, 20K LOC) |
| **Issue Creation** | < 5 sec per issue | Parallel creation for speed |
| **API Response** | < 500ms | Cached responses |
| **Codebase Size Limit** | 500 files / 100K LOC | Warn user if exceeded |
| **Memory Usage** | < 256 MB | Streaming large files |
| **Cost per Analysis** | < $0.10 | Model tokens + API calls |

---

## Tech Stack

| Layer | Choice | Why |
|---|---|---|
| **Frontend** | Next.js + TypeScript | SSR, built-in API routes, easy deployment |
| **UI Framework** | React 19 | Latest features, hooks |
| **Data Fetching** | TanStack Query | Caching, retry logic, loading states |
| **Validation** | Zod | Type-safe schema validation |
| **Database** | MongoDB | Flexible schema, JSON-native, good for analysis storage |
| **API Client** | Node.js built-in fetch | No extra dependency |
| **Testing** | Vitest + Testing Library | Fast, modern, great DX |
| **Linting** | ESLint | Code quality |
| **Type Checking** | TypeScript | Type safety |
| **Deployment** | Cloud Run + Docker | Serverless, cost-effective, scales to zero |

---

## Design Sources & References

- **GitHub API**: https://docs.github.com/en/rest
- **GitLab API**: https://docs.gitlab.com/ee/api/
- **MongoDB**: https://www.mongodb.com/docs/
- **Next.js**: https://nextjs.org/docs
- **Three.js** (future 3D character): https://threejs.org/

---

## Future Enhancements (Not MVP)

- Dashboard with trend visualization
- Slack/email notifications
- Custom analysis rules per team
- Team collaboration & reviews
- Code quality metrics (complexity, duplication)
- Performance profiling integration
- Security scanning integration (SAST/DAST)
