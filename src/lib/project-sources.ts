import { MongoClient, type Db } from "mongodb";
import { z } from "zod";
import type {
  ParsedReleaseReadinessInput,
  ReleaseReadinessInput,
  ReleaseReadinessReport
} from "@/lib/release-readiness";
import { releaseReadinessInputSchema } from "@/lib/release-readiness";

export class IntegrationConfigurationError extends Error {
  constructor(
    message: string,
    readonly missing: string[] = []
  ) {
    super(message);
    this.name = "IntegrationConfigurationError";
  }
}

export class IntegrationReadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "IntegrationReadError";
  }
}

type GitLabReleaseReadinessSourceConfig = {
  baseUrl: string;
  projectId?: string;
  readToken?: string;
  fetcher?: typeof fetch;
};

type ReadReleaseReadinessOptions = {
  currentDate?: string;
};

const gitLabIssueSchema = z
  .object({
    id: z.union([z.string(), z.number()]).optional(),
    title: z.string().default("Untitled issue"),
    state: z.string().default("opened"),
    labels: z.array(z.string()).default([]),
    due_date: z.string().nullable().optional()
  })
  .passthrough();

const gitLabMergeRequestSchema = z
  .object({
    id: z.union([z.string(), z.number()]).optional(),
    iid: z.union([z.string(), z.number()]),
    title: z.string().default("Untitled merge request"),
    state: z.string().default("opened")
  })
  .passthrough();

const gitLabApprovalSchema = z
  .object({
    approved: z.boolean().optional()
  })
  .passthrough();

const gitLabChangesSchema = z
  .object({
    changes: z
      .array(
        z
          .object({
            new_path: z.string().optional(),
            old_path: z.string().optional()
          })
          .passthrough()
      )
      .default([])
  })
  .passthrough();

const gitLabPipelineSchema = z
  .object({
    id: z.union([z.string(), z.number()]).optional(),
    status: z.string().default("unknown")
  })
  .passthrough();

const bugMemoryRecordSchema = z
  .object({
    projectId: z.string(),
    title: z.string(),
    severity: z.string().default("medium"),
    status: z.string().default("open"),
    relatedFiles: z.array(z.string()).default([]),
    preventionNote: z.string().optional()
  })
  .passthrough();

const testFilePattern =
  /(^|[/\\])(__tests__|tests?|specs?)([/\\])|(\.|-)(spec|test)\.[a-z0-9]+$/i;

export class GitLabReleaseReadinessSource {
  private readonly fetcher: typeof fetch;

  constructor(private readonly config: GitLabReleaseReadinessSourceConfig) {
    this.fetcher = config.fetcher ?? fetch;
  }

  async readReleaseReadinessInput(
    options: ReadReleaseReadinessOptions = {}
  ): Promise<ParsedReleaseReadinessInput> {
    this.assertConfigured();

    const [rawIssues, rawMergeRequests, rawPipelines] = await Promise.all([
      this.getJson("/issues?state=opened&per_page=100"),
      this.getJson("/merge_requests?state=opened&per_page=20"),
      this.getJson("/pipelines?per_page=20")
    ]);
    const issues = z.array(gitLabIssueSchema).parse(rawIssues).map((issue) => ({
      id: issue.id,
      title: issue.title,
      state: issue.state,
      labels: issue.labels,
      dueDate: issue.due_date ?? undefined,
      severity: inferSeverity(issue.labels)
    }));
    const pipelines = z.array(gitLabPipelineSchema).parse(rawPipelines).map(
      (pipeline) => ({
        id: pipeline.id,
        status: pipeline.status
      })
    );
    const mergeRequests = await Promise.all(
      z.array(gitLabMergeRequestSchema).parse(rawMergeRequests).map(
        async (mergeRequest) => {
          const [rawApprovals, rawChanges] = await Promise.all([
            this.getJson(`/merge_requests/${mergeRequest.iid}/approvals`),
            this.getJson(`/merge_requests/${mergeRequest.iid}/changes`)
          ]);
          const approvals = gitLabApprovalSchema.parse(rawApprovals);
          const changes = gitLabChangesSchema.parse(rawChanges);
          const allChangedFiles = changes.changes
            .map((change) => change.new_path ?? change.old_path)
            .filter((path): path is string => Boolean(path));
          const testFilesChanged = allChangedFiles.filter((path) =>
            testFilePattern.test(path)
          );
          const changedFiles = allChangedFiles.filter(
            (path) => !testFilePattern.test(path)
          );

          return {
            id: mergeRequest.id,
            title: mergeRequest.title,
            state: mergeRequest.state,
            approved: approvals.approved,
            changedFiles,
            testFilesChanged
          };
        }
      )
    );

    return releaseReadinessInputSchema.parse({
      currentDate: options.currentDate,
      issues,
      mergeRequests,
      pipelines
    });
  }

  private async getJson(path: string): Promise<unknown> {
    const response = await this.fetcher(this.gitLabProjectUrl(path), {
      headers: {
        Accept: "application/json",
        "PRIVATE-TOKEN": this.config.readToken ?? ""
      }
    });

    if (!response.ok) {
      throw new IntegrationReadError(
        `GitLab read failed with HTTP ${response.status}.`
      );
    }

    return response.json();
  }

  private gitLabProjectUrl(path: string) {
    const projectId = encodeURIComponent(this.config.projectId ?? "");
    const baseUrl = this.config.baseUrl.replace(/\/+$/, "");

    return `${baseUrl}/api/v4/projects/${projectId}${path}`;
  }

  private assertConfigured() {
    const requiredValues: Array<[string, string | undefined]> = [
      ["GITLAB_BASE_URL", this.config.baseUrl],
      ["GITLAB_PROJECT_ID", this.config.projectId],
      ["GITLAB_READ_TOKEN", this.config.readToken]
    ];
    const missing = requiredValues.filter(([, value]) => !value).map(([name]) => name);

    if (missing.length > 0) {
      throw new IntegrationConfigurationError(
        "GitLab release source is missing required configuration.",
        missing
      );
    }
  }
}

type MongoCursorLike = {
  sort(sort: Record<string, 1 | -1>): MongoCursorLike;
  limit(limit: number): MongoCursorLike;
  toArray(): Promise<unknown[]>;
};

type MongoCollectionLike = {
  find(query: Record<string, unknown>): MongoCursorLike;
  insertOne(document: Record<string, unknown>): Promise<unknown>;
};

type MongoDatabaseLike = {
  collection(name: string): MongoCollectionLike;
};

type SaveReleaseReportInput = {
  projectId: string;
  report: ReleaseReadinessReport;
  createdAt?: string;
};

export class MongoDbReleaseMemorySource {
  constructor(
    private readonly db: MongoDatabaseLike,
    private readonly closeClient?: () => Promise<void>
  ) {}

  async readReleaseReadinessInput(
    projectId: string
  ): Promise<ParsedReleaseReadinessInput> {
    if (!projectId) {
      throw new IntegrationConfigurationError(
        "MongoDB release memory is missing a project id.",
        ["GITLAB_PROJECT_ID"]
      );
    }

    const records = await this.db
      .collection("bug_memory")
      .find({
        projectId
      })
      .sort({
        createdAt: -1
      })
      .limit(100)
      .toArray();
    const bugMemory = z.array(bugMemoryRecordSchema).parse(records);
    const unresolvedRiskMemory = bugMemory.filter(
      (record) =>
        !isClosedStatus(record.status) &&
        ["critical", "high"].includes(normalizeSeverity(record.severity))
    );
    const issues = unresolvedRiskMemory.map((record) => {
      const severity = normalizeSeverity(record.severity);

      return {
        title: `Bug memory: ${record.title}`,
        state: "opened",
        labels: ["bug-memory", `severity::${severity}`],
        severity
      };
    });
    const files = unresolvedRiskMemory.flatMap((record) =>
      record.relatedFiles.map((path) => ({
        path,
        content: buildBugMemoryFileContent(record),
        source: "mongodb" as const
      }))
    );

    return releaseReadinessInputSchema.parse({
      issues,
      files
    });
  }

  async saveReleaseReport(input: SaveReleaseReportInput): Promise<void> {
    await this.db.collection("release_reports").insertOne({
      projectId: input.projectId,
      score: input.report.score,
      status: input.report.status,
      summary: input.report.summary,
      report: input.report,
      createdAt: input.createdAt ?? new Date().toISOString()
    });
  }

  async close(): Promise<void> {
    await this.closeClient?.();
  }
}

export async function connectMongoDbReleaseMemorySource(config: {
  uri?: string;
  dbName: string;
}): Promise<MongoDbReleaseMemorySource> {
  if (!config.uri) {
    throw new IntegrationConfigurationError(
      "MongoDB release memory is missing a connection string.",
      ["MONGODB_URI"]
    );
  }

  const client = new MongoClient(config.uri);

  await client.connect();

  return new MongoDbReleaseMemorySource(client.db(config.dbName) as Db, () =>
    client.close()
  );
}

export function mergeReleaseReadinessInputs(
  ...inputs: ReleaseReadinessInput[]
): ParsedReleaseReadinessInput {
  return releaseReadinessInputSchema.parse({
    currentDate: inputs.find((input) => input.currentDate)?.currentDate,
    issues: inputs.flatMap((input) => input.issues ?? []),
    mergeRequests: inputs.flatMap((input) => input.mergeRequests ?? []),
    pipelines: inputs.flatMap((input) => input.pipelines ?? []),
    files: inputs.flatMap((input) => input.files ?? []),
    checklist: Object.assign({}, ...inputs.map((input) => input.checklist ?? {}))
  });
}

export async function readConnectedReleaseReadinessInput(config: {
  gitLabBaseUrl: string;
  gitLabProjectId?: string;
  gitLabReadToken?: string;
  mongoDbUri?: string;
  mongoDbName: string;
  currentDate?: string;
}): Promise<ParsedReleaseReadinessInput> {
  assertConnectedSourceConfig(config);

  const gitLabSource = new GitLabReleaseReadinessSource({
    baseUrl: config.gitLabBaseUrl,
    projectId: config.gitLabProjectId,
    readToken: config.gitLabReadToken
  });
  const mongoSource = await connectMongoDbReleaseMemorySource({
    uri: config.mongoDbUri,
    dbName: config.mongoDbName
  });

  try {
    const [gitLabInput, mongoInput] = await Promise.all([
      gitLabSource.readReleaseReadinessInput({
        currentDate: config.currentDate
      }),
      mongoSource.readReleaseReadinessInput(config.gitLabProjectId ?? "")
    ]);

    return mergeReleaseReadinessInputs(gitLabInput, mongoInput);
  } finally {
    await mongoSource.close();
  }
}

function assertConnectedSourceConfig(config: {
  gitLabBaseUrl: string;
  gitLabProjectId?: string;
  gitLabReadToken?: string;
  mongoDbUri?: string;
}) {
  const requiredValues: Array<[string, string | undefined]> = [
    ["GITLAB_BASE_URL", config.gitLabBaseUrl],
    ["GITLAB_PROJECT_ID", config.gitLabProjectId],
    ["GITLAB_READ_TOKEN", config.gitLabReadToken],
    ["MONGODB_URI", config.mongoDbUri]
  ];
  const missing = requiredValues.filter(([, value]) => !value).map(([name]) => name);

  if (missing.length > 0) {
    throw new IntegrationConfigurationError(
      "Connected project sources are missing required configuration.",
      missing
    );
  }
}

function inferSeverity(labels: string[]) {
  const normalizedLabels = labels.map((label) => label.toLowerCase());
  const severityLabel = normalizedLabels.find((label) =>
    label.startsWith("severity::")
  );

  if (severityLabel) {
    return severityLabel.replace("severity::", "");
  }

  if (
    normalizedLabels.some((label) =>
      ["blocker", "critical", "p0"].includes(label)
    )
  ) {
    return "critical";
  }

  if (normalizedLabels.some((label) => ["high", "p1"].includes(label))) {
    return "high";
  }

  return undefined;
}

function normalizeSeverity(severity: string) {
  const normalized = severity.trim().toLowerCase();

  if (["critical", "blocker", "p0"].includes(normalized)) {
    return "critical";
  }

  if (["high", "p1"].includes(normalized)) {
    return "high";
  }

  if (["low", "p3"].includes(normalized)) {
    return "low";
  }

  return "medium";
}

function isClosedStatus(status: string) {
  return ["closed", "done", "resolved"].includes(status.toLowerCase());
}

function buildBugMemoryFileContent(
  record: z.output<typeof bugMemoryRecordSchema>
) {
  const prevention = record.preventionNote
    ? ` Prevention: ${record.preventionNote}`
    : "";

  return `Known bug memory: ${record.title}.${prevention}`;
}
