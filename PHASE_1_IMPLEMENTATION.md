# Phase 1 Implementation Guide

**Phase**: MVP Backend  
**Goal**: Implement autonomous codebase analysis and automatic issue creation  
**Timeline**: 1-2 weeks  
**Status**: 🚧 IN PROGRESS

---

## What We Have ✅

- ✅ Phase 1 UI complete (analyzer component with progress, results, history)
- ✅ UI tests written (10 test cases)
- ✅ MongoDB connection ready
- ✅ GitHub/GitLab API framework in place
- ✅ Documentation and design specs complete

---

## What We Need to Build 🚧

### 1. Documentation Reader

**File**: `src/lib/doc-reader.ts`

**What it does**:
- Fetches README.md and markdown files from GitHub/GitLab
- Parses markdown to extract project goal, tech stack, team info
- Returns structured data for context

**Inputs**:
```typescript
{
  projectUrl: string;      // https://github.com/my-team/my-app
  platform: "github" | "gitlab";
  token: string;
}
```

**Outputs**:
```typescript
{
  projectGoal: string;
  techStack: string[];
  deploymentInfo: string;
  knownIssues: string[];
}
```

**Test Plan**:
- ✅ Parse valid README.md
- ✅ Extract goal, tech stack, team
- ✅ Handle missing docs gracefully
- ✅ Handle large docs (10MB+)

**Estimated time**: 2-3 hours

---

### 2. Codebase Crawler

**File**: `src/lib/codebase-crawler.ts`

**What it does**:
- Recursively reads all code files from GitHub/GitLab
- Filters by code extensions (.ts, .tsx, .js, .py, etc.)
- Skips binary, node_modules, .git, build artifacts
- Returns complete file contents and structure

**Inputs**:
```typescript
{
  projectUrl: string;
  platform: "github" | "gitlab";
  token: string;
  fileLimit?: number;  // default: 500
}
```

**Outputs**:
```typescript
{
  filesAnalyzed: number;
  totalLinesOfCode: number;
  files: Array<{
    path: string;
    lines: number;
    language: string;
    content: string;
  }>;
  complexity: "low" | "medium" | "high";
}
```

**Test Plan**:
- ✅ Crawl 50-file project
- ✅ Handle 500+ file projects (warn/stop)
- ✅ Skip binary and dependency files
- ✅ Preserve file order and content
- ✅ Handle API rate limits with backoff

**Estimated time**: 3-4 hours

---

### 3. Code Analyzer

**File**: `src/lib/code-analyzer.ts`

**What it does**:
- Analyzes code files for 10+ issue types
- Detects test gaps, security issues, optimization opportunities, etc.
- Returns severity, file, line number, and recommendation

**Issue Types**:
| Type | Description | Example |
|---|---|---|
| `test_gap` | File with no tests | `src/utils.ts` has no `src/utils.test.ts` |
| `security` | Known vulnerable pattern | Hardcoded API key |
| `optimization` | Inefficient algorithm | O(n²) vs O(n log n) |
| `anti_pattern` | Bad code style | Deep nesting (>4 levels) |
| `complexity` | Function too long | 500+ line function |
| `dead_code` | Unused code | Unused imports |
| `code_smell` | General quality issue | Duplicate code blocks |
| `performance` | Performance issue | Missing indexing |
| `dependency` | Outdated/vulnerable deps | Known CVE in package |

**Inputs**:
```typescript
{
  files: CodebaseFile[];
  projectGoal: string;
}
```

**Outputs**:
```typescript
{
  issues: Array<{
    id: string;
    type: string;
    file: string;
    line?: number;
    severity: "low" | "medium" | "high";
    title: string;
    description: string;
    suggestion: string;
  }>;
}
```

**Test Plan**:
- ✅ Unit test each issue detector
- ✅ Test false positives (< 5%)
- ✅ Test on real open-source projects
- ✅ Verify severity classifications
- ✅ Handle large files (10K+ lines)

**Estimated time**: 4-6 hours

---

### 4. Sprint Board Reader

**File**: `src/lib/sprint-reader.ts`

**What it does**:
- Fetches GitHub Projects or GitLab Milestones
- Reads all issues, PRs, and milestone status
- Extracts topic/label information
- Returns sprint board structure

**Inputs**:
```typescript
{
  projectUrl: string;
  platform: "github" | "gitlab";
  token: string;
}
```

**Outputs**:
```typescript
{
  milestones: Array<{
    name: string;
    dueDate: string;
    issues: Array<{
      id: string;
      title: string;
      state: string;
      labels: string[];
      assignee: string;
    }>;
  }>;
}
```

**Test Plan**:
- ✅ Read GitHub Projects
- ✅ Read GitLab Milestones
- ✅ Handle large boards (100+ issues)
- ✅ Parse due dates correctly
- ✅ Handle filtering by status

**Estimated time**: 2-3 hours

---

### 5. Alignment Verifier

**File**: `src/lib/alignment-verifier.ts`

**What it does**:
- Compares codebase against sprint board
- Detects orphaned issues (in sprint but not in code)
- Detects hidden work (in code but not in sprint)
- Calculates alignment score

**Inputs**:
```typescript
{
  codebaseSnapshot: CodebaseData;
  sprintBoard: SprintData;
  projectGoal: string;
}
```

**Outputs**:
```typescript
{
  alignment: "full" | "partial" | "poor";
  score: number; // 0-100
  findings: Array<{
    type: "orphaned_issue" | "hidden_work" | "stale_issue";
    problem: string;
    suggestion: string;
  }>;
}
```

**Test Plan**:
- ✅ Detect orphaned issues
- ✅ Detect untracked code work
- ✅ Calculate alignment percentage
- ✅ Handle multi-issue features
- ✅ Handle ambiguous matches

**Estimated time**: 2-3 hours

---

### 6. Issue Auto-Creator

**File**: `src/lib/issue-creator.ts`

**What it does**:
- Creates GitHub/GitLab issues automatically
- Deduplicates (doesn't create duplicate issues)
- Formats issue description with file, line, why, and fix suggestion
- Returns created issue IDs and URLs

**Inputs**:
```typescript
{
  projectUrl: string;
  platform: "github" | "gitlab";
  token: string;
  issues: DetectedIssue[];
  existingIssues: GitHubIssue[]; // for dedup check
}
```

**Outputs**:
```typescript
{
  createdIssues: Array<{
    id: string;
    number: number;
    url: string;
    title: string;
  }>;
  skipped: Array<{
    reason: "already_exists" | "invalid" | "duplicate";
    title: string;
  }>;
}
```

**Issue Template**:
```markdown
## Problem
{severity} {type} in {file}

## Details
- **File**: {file}
- **Type**: {issue.type}
- **Severity**: {severity}

## Why This Matters
{issue.description}

## Suggested Fix
{issue.suggestion}

---
*DevFlow Agent auto-created this issue*
```

**Test Plan**:
- ✅ Create issue successfully
- ✅ Dedup existing issues (don't duplicate)
- ✅ Attach correct labels and severity
- ✅ Format description clearly
- ✅ Handle API rate limits
- ✅ Handle permission errors

**Estimated time**: 3-4 hours

---

### 7. Analysis API Routes

**Files**:
- `src/app/api/analyze/route.ts`
- `src/app/api/analysis/[id]/route.ts`
- `src/app/api/analysis/history/route.ts`

**POST /api/analyze**
```typescript
Request:
{
  projectUrl: string;
  platform: "github" | "gitlab";
  token: string;
}

Response:
{
  analysisId: string;
  status: "completed" | "in_progress" | "failed";
  issuesCreated: number;
  issueLinks: string[];
  summary: string;
  timestamp: string;
}
```

**GET /api/analysis/:id**
```typescript
Response:
{
  projectUrl: string;
  filesAnalyzed: number;
  linesOfCode: number;
  issues: DetectedIssue[];
  testCoverage: number;
  alignment: AlignmentReport;
  timestamp: string;
}
```

**GET /api/analysis/history**
```typescript
Response:
{
  analyses: Array<{
    id: string;
    projectUrl: string;
    timestamp: string;
    issuesCreated: number;
    testCoverage: number;
  }>;
}
```

**Test Plan**:
- ✅ POST /api/analyze creates analysis
- ✅ GET /api/analysis/:id returns results
- ✅ GET /api/analysis/history returns list
- ✅ Error handling for invalid URLs
- ✅ Error handling for invalid tokens
- ✅ Rate limiting and timeout handling

**Estimated time**: 2-3 hours

---

### 8. MongoDB Collections

**Collections to create**:

```javascript
// analysis_snapshots
{
  _id: ObjectId,
  projectId: string,          // unique identifier
  projectUrl: string,
  platform: "github" | "gitlab",
  timestamp: Date,
  filesAnalyzed: number,
  linesOfCode: number,
  testCoverage: number,
  files: [{ path, lines, language }],
  issues: [{ type, file, line, severity, title }],
  alignment: { score, type, findings }
}

// auto_created_issues
{
  _id: ObjectId,
  projectId: string,
  analysisId: string,
  issueId: string,
  platformIssueId: number,
  url: string,
  title: string,
  createdAt: Date,
  status: "open" | "in_progress" | "fixed" | "closed"
}

// analysis_history
{
  _id: ObjectId,
  projectId: string,
  projectUrl: string,
  timestamp: Date,
  issuesCreated: number,
  filesAnalyzed: number,
  testCoverage: number
}
```

**Test Plan**:
- ✅ Schema validation
- ✅ Index creation
- ✅ Query performance
- ✅ Update operations
- ✅ Data retention cleanup

**Estimated time**: 1-2 hours

---

### 9. Integration Tests

**File**: `src/__tests__/integration/analysis-flow.test.ts`

**Test scenarios**:
1. Submit project link → Analysis starts → Progress updates → Results received
2. Analysis stores data in MongoDB
3. Created issues are tracked
4. Re-analyze same project → Detects improvements
5. Large project (500+ files) → Handles gracefully
6. Invalid URL → Returns error
7. Invalid token → Returns error
8. GitHub project → Creates issues on GitHub
9. GitLab project → Creates issues on GitLab

**Estimated time**: 2-3 hours

---

## Implementation Order

**Week 1**:
1. Documentation Reader (2-3 hrs)
2. Codebase Crawler (3-4 hrs)
3. Code Analyzer (4-6 hrs)
4. Basic MongoDB collections (1-2 hrs)

**Week 2**:
5. Sprint Board Reader (2-3 hrs)
6. Alignment Verifier (2-3 hrs)
7. Issue Auto-Creator (3-4 hrs)
8. API routes (2-3 hrs)
9. Integration tests (2-3 hrs)

---

## Success Criteria for Phase 1

- ✅ All components implemented and tested
- ✅ Can submit project link and get autonomous analysis
- ✅ Issues automatically created on GitHub/GitLab
- ✅ Analysis stored in MongoDB
- ✅ No user approvals needed for analysis or issue creation
- ✅ All tests passing (100%)
- ✅ End-to-end test: submit link → get issues created (< 2 min)
- ✅ Cost per analysis < $0.10
- ✅ Documentation updated
- ✅ Ready for Phase 2 (monitoring)

---

## Testing Checklist

- [ ] Unit tests for each component (100% coverage)
- [ ] Contract tests for GitHub/GitLab API
- [ ] Integration test with sample project
- [ ] End-to-end test: submit link → auto-create issues
- [ ] Error handling tests
- [ ] Rate limit handling tests
- [ ] Security tests (token handling, secret redaction)
- [ ] Performance tests (large codebase, timeout handling)
- [ ] Playwright E2E test for UI flow
- [ ] MongoDB tests (schema, indexes, queries)

---

## Deployment Readiness

- [ ] All Phase 1 tests passing
- [ ] Code review completed
- [ ] Security review completed
- [ ] Cost verified (< $0.10 per analysis)
- [ ] Secrets properly encrypted
- [ ] Error logging configured
- [ ] Monitoring/alerting set up
- [ ] Deployment tested
- [ ] Rollback plan documented

---

## Next Steps After Phase 1

Once Phase 1 is complete:
- **Phase 2**: Continuous monitoring (scheduled re-checks, auto status updates)
- **Phase 3**: Frontend dashboard and trends
- **Phase 4**: Slack/email notifications, custom rules

---

## Questions to Clarify

- [ ] What's the max codebase size we support? (500 files, 100K LOC?)
- [ ] Should we support private repos? (Yes, with token auth)
- [ ] Should we support GitHub Enterprise / GitLab self-hosted? (Phase 2+)
- [ ] Do we need approval before creating issues? (No, fully autonomous MVP)
- [ ] How long should we keep analysis history? (Forever, cleanup after 1 year)
- [ ] Should we support multiple platforms in one analysis? (Phase 2+)

---

## Team Assignments

- **Thien**: Product oversight, testing strategy, deployment
- **Phuoc**: Implementation, code review, documentation

---

**Status**: Ready to start Phase 1 implementation 🚀
