import { z } from "zod";

const issueSchema = z.object({
  id: z.union([z.string(), z.number()]).optional(),
  title: z.string().default("Untitled issue"),
  state: z.string().default("opened"),
  labels: z.array(z.string()).default([]),
  dueDate: z.string().optional(),
  severity: z.string().optional()
});

const mergeRequestSchema = z.object({
  id: z.union([z.string(), z.number()]).optional(),
  title: z.string().default("Untitled merge request"),
  state: z.string().default("opened"),
  approved: z.boolean().optional(),
  changedFiles: z.array(z.string()).default([]),
  testFilesChanged: z.array(z.string()).default([])
});

const pipelineSchema = z.object({
  id: z.union([z.string(), z.number()]).optional(),
  status: z.string().default("unknown")
});

const projectFileSchema = z.object({
  path: z.string().trim().min(1),
  content: z.string().default(""),
  source: z.enum(["upload", "gitlab", "mongodb"]).default("upload")
});

const checklistSchema = z.object({
  hasRollbackPlan: z.boolean().optional(),
  deploymentDocsCurrent: z.boolean().optional()
});

export const releaseReadinessInputSchema = z.object({
  currentDate: z.string().optional(),
  issues: z.array(issueSchema).default([]),
  mergeRequests: z.array(mergeRequestSchema).default([]),
  pipelines: z.array(pipelineSchema).default([]),
  files: z.array(projectFileSchema).default([]),
  checklist: checklistSchema.default({})
});

export type ReleaseReadinessInput = z.input<typeof releaseReadinessInputSchema>;
export type ParsedReleaseReadinessInput = z.output<
  typeof releaseReadinessInputSchema
>;

export type ReleaseReadinessStatus =
  | "needs_context"
  | "ready"
  | "mostly_ready"
  | "risky"
  | "not_ready";

export type ReleaseDeduction = {
  id: string;
  label: string;
  points: number;
  severity: "low" | "medium" | "high";
  details: string[];
  recommendation: string;
};

export type ReleaseEvidence = {
  filesAnalyzed: number;
  connectedIssues: number;
  connectedMergeRequests: number;
  connectedPipelines: number;
  riskyFiles: string[];
  testFiles: string[];
  deploymentFiles: string[];
};

export type ReleaseReadinessReport = {
  score: number | null;
  status: ReleaseReadinessStatus;
  summary: string;
  deductions: ReleaseDeduction[];
  evidence: ReleaseEvidence;
  recommendedActions: string[];
};

const riskyPathPatterns = [
  "auth",
  "session",
  "permission",
  "checkout",
  "payment",
  "stripe",
  "webhook",
  "database",
  "migration",
  "schema",
  "deploy",
  "docker",
  "cloud",
  "infra",
  "security",
  "middleware"
];

const codeFilePattern = /\.(cjs|cts|go|java|js|jsx|mjs|mts|php|py|rb|rs|ts|tsx)$/i;
const testFilePattern =
  /(^|[/\\])(__tests__|tests?|specs?)([/\\])|(\.|-)(spec|test)\.[a-z0-9]+$/i;
const deploymentFilePattern =
  /(^|[/\\])(\.github[/\\]workflows|\.gitlab-ci\.ya?ml|Dockerfile|docker-compose\.ya?ml|cloudbuild\.ya?ml|k8s|kubernetes|terraform|vercel\.json|render\.ya?ml|fly\.toml)|(^|[/\\])deploy/i;
const docsFilePattern = /(^|[/\\])(readme|docs?|deployment|release)/i;
const deductionOrder = [
  "open_critical_issues",
  "failed_pipelines",
  "unreviewed_merge_requests",
  "risky_merge_requests_without_tests",
  "uploaded_risky_files_without_tests",
  "uploaded_code_without_tests",
  "overdue_issues",
  "missing_rollback_plan",
  "uploaded_deployment_without_rollback",
  "outdated_deployment_docs",
  "uploaded_deployment_without_docs"
];

export function analyzeReleaseReadiness(
  rawInput: ReleaseReadinessInput
): ReleaseReadinessReport {
  const input = releaseReadinessInputSchema.parse(rawInput);
  const evidence = buildEvidence(input);
  const hasContext =
    evidence.filesAnalyzed > 0 ||
    evidence.connectedIssues > 0 ||
    evidence.connectedMergeRequests > 0 ||
    evidence.connectedPipelines > 0;

  if (!hasContext) {
    return {
      score: null,
      status: "needs_context",
      summary:
        "Release readiness cannot be scored until project files or connected project data are provided.",
      deductions: [],
      evidence,
      recommendedActions: [
        "Upload project files or connect GitLab/MongoDB before scoring release readiness."
      ]
    };
  }

  const deductions = [
    ...scoreConnectedIssues(input),
    ...scorePipelines(input),
    ...scoreMergeRequests(input),
    ...scoreUploadedFiles(input, evidence),
    ...scoreChecklist(input)
  ].sort(
    (left, right) =>
      deductionOrder.indexOf(left.id) - deductionOrder.indexOf(right.id)
  );

  const score = Math.max(
    0,
    100 - deductions.reduce((total, deduction) => total + deduction.points, 0)
  );
  const status = statusFromScore(score);

  return {
    score,
    status,
    summary: buildSummary(score, status, deductions),
    deductions,
    evidence,
    recommendedActions: buildRecommendedActions(deductions, status)
  };
}

function buildEvidence(input: ParsedReleaseReadinessInput): ReleaseEvidence {
  const paths = input.files.map((file) => file.path);

  return {
    filesAnalyzed: input.files.length,
    connectedIssues: input.issues.length,
    connectedMergeRequests: input.mergeRequests.length,
    connectedPipelines: input.pipelines.length,
    riskyFiles: paths.filter(isRiskyFile),
    testFiles: paths.filter(isTestFile),
    deploymentFiles: paths.filter(isDeploymentFile)
  };
}

function scoreConnectedIssues(
  input: ParsedReleaseReadinessInput
): ReleaseDeduction[] {
  const openCriticalIssues = input.issues.filter(
    (issue) => isOpen(issue.state) && isCriticalIssue(issue)
  );
  const overdueIssues = input.issues.filter((issue) =>
    isOverdue(issue.state, issue.dueDate, input.currentDate)
  );
  const deductions: ReleaseDeduction[] = [];

  if (openCriticalIssues.length > 0) {
    deductions.push({
      id: "open_critical_issues",
      label: "Open critical issues",
      points: openCriticalIssues.length * 20,
      severity: "high",
      details: openCriticalIssues.map((issue) => issue.title),
      recommendation: "Resolve open critical issues before release."
    });
  }

  if (overdueIssues.length > 0) {
    deductions.push({
      id: "overdue_issues",
      label: "Overdue issues",
      points: overdueIssues.length * 5,
      severity: "medium",
      details: overdueIssues.map((issue) => issue.title),
      recommendation: "Review overdue work and either close, defer, or assign it."
    });
  }

  return deductions;
}

function scorePipelines(
  input: ParsedReleaseReadinessInput
): ReleaseDeduction[] {
  const failedPipelines = input.pipelines.filter((pipeline) =>
    ["canceled", "cancelled", "failed"].includes(pipeline.status.toLowerCase())
  );

  if (failedPipelines.length === 0) {
    return [];
  }

  return [
    {
      id: "failed_pipelines",
      label: "Failed pipelines",
      points: failedPipelines.length * 10,
      severity: "high",
      details: failedPipelines.map(
        (pipeline) => `Pipeline ${pipeline.id ?? "unknown"}: ${pipeline.status}`
      ),
      recommendation: "Fix failed pipelines and rerun CI before release."
    }
  ];
}

function scoreMergeRequests(
  input: ParsedReleaseReadinessInput
): ReleaseDeduction[] {
  const openMergeRequests = input.mergeRequests.filter((mergeRequest) =>
    isOpen(mergeRequest.state)
  );
  const unreviewedMergeRequests = openMergeRequests.filter(
    (mergeRequest) => mergeRequest.approved === false
  );
  const riskyMergeRequestsWithoutTests = openMergeRequests.filter(
    (mergeRequest) =>
      mergeRequest.changedFiles.some(isRiskyFile) &&
      mergeRequest.testFilesChanged.length === 0
  );
  const deductions: ReleaseDeduction[] = [];

  if (unreviewedMergeRequests.length > 0) {
    deductions.push({
      id: "unreviewed_merge_requests",
      label: "Unreviewed merge requests",
      points: unreviewedMergeRequests.length * 10,
      severity: "medium",
      details: unreviewedMergeRequests.map(
        (mergeRequest) => mergeRequest.title
      ),
      recommendation: "Review and approve open merge requests before release."
    });
  }

  if (riskyMergeRequestsWithoutTests.length > 0) {
    deductions.push({
      id: "risky_merge_requests_without_tests",
      label: "Risky merge requests without tests",
      points: riskyMergeRequestsWithoutTests.length * 10,
      severity: "high",
      details: riskyMergeRequestsWithoutTests.map(
        (mergeRequest) => mergeRequest.title
      ),
      recommendation:
        "Add regression tests for risky merge requests before release."
    });
  }

  return deductions;
}

function scoreUploadedFiles(
  input: ParsedReleaseReadinessInput,
  evidence: ReleaseEvidence
): ReleaseDeduction[] {
  const deductions: ReleaseDeduction[] = [];
  const codeFiles = input.files.filter((file) => isCodeFile(file.path));
  const hasTests = evidence.testFiles.length > 0;
  const hasDeploymentFiles = evidence.deploymentFiles.length > 0;
  const hasDeploymentDocs = input.files.some((file) => isDocsFile(file.path));
  const hasRollbackPlan = input.files.some((file) =>
    /rollback|roll back|revert|restore/i.test(file.content)
  );

  if (evidence.riskyFiles.length > 0 && !hasTests) {
    deductions.push({
      id: "uploaded_risky_files_without_tests",
      label: "Uploaded risky files without tests",
      points: 10,
      severity: "high",
      details: evidence.riskyFiles,
      recommendation:
        "Upload or add matching tests for risky auth, payment, database, or deployment code."
    });
  } else if (codeFiles.length > 0 && !hasTests) {
    deductions.push({
      id: "uploaded_code_without_tests",
      label: "Uploaded code without tests",
      points: 5,
      severity: "medium",
      details: codeFiles.map((file) => file.path),
      recommendation: "Add or upload test files that cover the changed code."
    });
  }

  if (hasDeploymentFiles && !hasRollbackPlan) {
    deductions.push({
      id: "uploaded_deployment_without_rollback",
      label: "Deployment files without rollback plan",
      points: 10,
      severity: "high",
      details: evidence.deploymentFiles,
      recommendation:
        "Add rollback, revert, or restore instructions before release."
    });
  }

  if (hasDeploymentFiles && !hasDeploymentDocs) {
    deductions.push({
      id: "uploaded_deployment_without_docs",
      label: "Deployment files without release docs",
      points: 5,
      severity: "medium",
      details: evidence.deploymentFiles,
      recommendation:
        "Add or upload release/deployment documentation for the deployment config."
    });
  }

  return deductions;
}

function scoreChecklist(
  input: ParsedReleaseReadinessInput
): ReleaseDeduction[] {
  const deductions: ReleaseDeduction[] = [];

  if (input.checklist.hasRollbackPlan === false) {
    deductions.push({
      id: "missing_rollback_plan",
      label: "Missing rollback plan",
      points: 10,
      severity: "high",
      details: ["Release checklist says rollback plan is missing."],
      recommendation: "Write and review rollback instructions before release."
    });
  }

  if (input.checklist.deploymentDocsCurrent === false) {
    deductions.push({
      id: "outdated_deployment_docs",
      label: "Outdated deployment docs",
      points: 5,
      severity: "medium",
      details: ["Release checklist says deployment documentation is outdated."],
      recommendation: "Update deployment documentation before release."
    });
  }

  return deductions;
}

function statusFromScore(score: number): ReleaseReadinessStatus {
  if (score >= 90) {
    return "ready";
  }

  if (score >= 75) {
    return "mostly_ready";
  }

  if (score >= 60) {
    return "risky";
  }

  return "not_ready";
}

function buildSummary(
  score: number,
  status: ReleaseReadinessStatus,
  deductions: ReleaseDeduction[]
) {
  if (deductions.length === 0) {
    return `Release readiness score is ${score}/100 with status ${status}. No deterministic blockers were found in the provided context.`;
  }

  return `Release readiness score is ${score}/100 with status ${status}. ${deductions.length} risk category was found from the provided context.`;
}

function buildRecommendedActions(
  deductions: ReleaseDeduction[],
  status: ReleaseReadinessStatus
) {
  if (status === "ready" && deductions.length === 0) {
    return ["Keep CI passing and re-run this check after any risky change."];
  }

  return Array.from(
    new Set(deductions.map((deduction) => deduction.recommendation))
  );
}

function isOpen(state: string) {
  return ["open", "opened"].includes(state.toLowerCase());
}

function isCriticalIssue(issue: z.output<typeof issueSchema>) {
  const searchableText = [
    issue.title,
    issue.severity ?? "",
    ...issue.labels
  ]
    .join(" ")
    .toLowerCase();

  return /\b(blocker|critical|severity::critical|p0)\b/.test(searchableText);
}

function isOverdue(
  state: string,
  dueDate: string | undefined,
  currentDate: string | undefined
) {
  if (!dueDate || !currentDate || !isOpen(state)) {
    return false;
  }

  return Date.parse(dueDate) < Date.parse(currentDate);
}

function isRiskyFile(path: string) {
  const normalizedPath = path.toLowerCase();

  return riskyPathPatterns.some((pattern) => normalizedPath.includes(pattern));
}

function isCodeFile(path: string) {
  return codeFilePattern.test(path);
}

function isTestFile(path: string) {
  return testFilePattern.test(path);
}

function isDeploymentFile(path: string) {
  return deploymentFilePattern.test(path);
}

function isDocsFile(path: string) {
  return docsFilePattern.test(path);
}
