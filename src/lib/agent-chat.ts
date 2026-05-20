import { z } from "zod";
import { validateEnv } from "@/lib/env";
import { getMongoDatabase } from "@/lib/mongodb";
import {
  IntegrationConfigurationError,
  mergeReleaseReadinessInputs,
  MongoDbReleaseMemorySource,
  readConnectedReleaseReadinessInput
} from "@/lib/project-sources";
import {
  analyzeReleaseReadiness,
  type ReleaseReadinessReport,
  releaseReadinessInputSchema
} from "@/lib/release-readiness";

export const agentChatRequestSchema = releaseReadinessInputSchema.extend({
  conversationId: z.string().trim().min(1).default("release"),
  message: z.string().trim().default(""),
  projectId: z.string().trim().min(1).optional(),
  useConnectedSources: z.boolean().default(false)
});

export type AgentChatRequest = z.input<typeof agentChatRequestSchema>;

export type AgentChatReply = {
  reply: string;
  releaseReport?: ReleaseReadinessReport;
  persistence: {
    status: "saved" | "skipped";
    reason?: string;
  };
};

export async function handleAgentChatRequest(
  rawInput: AgentChatRequest
): Promise<AgentChatReply> {
  const env = validateEnv();
  const request = agentChatRequestSchema.parse(rawInput);
  const projectId = request.projectId ?? env.GITLAB_PROJECT_ID ?? "local-devflow-agent";
  const message = request.message.trim();
  const wantsMemory = isMemoryRequest(request.conversationId, message);
  const wantsRelease = isReleaseRequest(request.conversationId, message);
  let input = releaseReadinessInputSchema.parse(request);
  const db = env.MONGODB_URI
    ? await getMongoDatabase({
        uri: env.MONGODB_URI,
        dbName: env.MONGODB_DB_NAME
      })
    : undefined;

  if (request.useConnectedSources) {
    const connectedInput = await readConnectedReleaseReadinessInput({
      gitLabBaseUrl: env.GITLAB_BASE_URL,
      gitLabProjectId: env.GITLAB_PROJECT_ID,
      gitLabReadToken: env.GITLAB_READ_TOKEN,
      mongoDbUri: env.MONGODB_URI,
      mongoDbName: env.MONGODB_DB_NAME,
      currentDate: request.currentDate
    });

    input = mergeReleaseReadinessInputs(input, connectedInput);
  } else if (wantsMemory && db) {
    const mongoSource = new MongoDbReleaseMemorySource(db);
    const memoryInput = await mongoSource.readReleaseReadinessInput(projectId);

    input = mergeReleaseReadinessInputs(input, memoryInput);
  }

  const shouldScoreRelease =
    wantsRelease ||
    request.files.length > 0 ||
    input.issues.length > 0 ||
    input.mergeRequests.length > 0 ||
    input.pipelines.length > 0;
  const releaseReport = shouldScoreRelease
    ? analyzeReleaseReadiness(input)
    : undefined;
  const reply = buildBackendReply({
    input,
    message,
    projectId,
    releaseReport,
    wantsMemory,
    mongoConfigured: Boolean(env.MONGODB_URI)
  });
  const persistence = db
    ? await saveBackendTurn({
        conversationId: request.conversationId,
        message,
        projectId,
        reply,
        releaseReport,
        db
      })
    : {
        status: "skipped" as const,
        reason: "MONGODB_URI is not configured."
      };

  return {
    reply,
    releaseReport,
    persistence
  };
}

function buildBackendReply(input: {
  input: z.output<typeof releaseReadinessInputSchema>;
  message: string;
  projectId: string;
  releaseReport?: ReleaseReadinessReport;
  wantsMemory: boolean;
  mongoConfigured: boolean;
}) {
  if (input.releaseReport) {
    const scoreLabel =
      input.releaseReport.score === null
        ? "needs more context"
        : `${input.releaseReport.score}/100`;
    const topRisk = input.releaseReport.deductions[0];
    const riskLabel = topRisk
      ? `Top risk: ${topRisk.label} (-${topRisk.points}).`
      : "No deterministic blockers were found.";
    const nextAction =
      topRisk?.recommendation ??
      input.releaseReport.recommendedActions[0] ??
      "Keep CI passing and re-run the release check after risky changes.";

    return `${input.releaseReport.summary} Score: ${scoreLabel}. ${riskLabel} Next: ${nextAction}`;
  }

  if (input.wantsMemory) {
    if (!input.mongoConfigured) {
      return "MongoDB memory is implemented, but MONGODB_URI is not configured yet. Set up MongoDB, then save bug-memory records through /api/bug-memory.";
    }

    return `MongoDB memory is connected for ${input.projectId}. No unresolved high-risk bug-memory records were found yet.`;
  }

  if (input.input.files.length > 0) {
    const fileNames = input.input.files.map((file) => file.path).join(", ");
    const totalCharacters = input.input.files.reduce(
      (total, file) => total + file.content.length,
      0
    );

    return `Backend received ${input.input.files.length} file${
      input.input.files.length === 1 ? "" : "s"
    } (${totalCharacters} characters): ${fileNames}. Ask for release readiness, test gaps, code risk, or bug memory.`;
  }

  return "Backend is running. Add uploaded project files or configure GitLab and MongoDB sources for project-specific analysis.";
}

async function saveBackendTurn(input: {
  conversationId: string;
  message: string;
  projectId: string;
  reply: string;
  releaseReport?: ReleaseReadinessReport;
  db: {
    collection(name: string): {
      insertMany?(documents: Record<string, unknown>[]): Promise<unknown>;
      insertOne(document: Record<string, unknown>): Promise<unknown>;
    };
  };
}) {
  const createdAt = new Date().toISOString();
  const messages = [
    {
      projectId: input.projectId,
      conversationId: input.conversationId,
      role: "user",
      text: input.message,
      createdAt
    },
    {
      projectId: input.projectId,
      conversationId: input.conversationId,
      role: "agent",
      text: input.reply,
      createdAt
    }
  ];
  const collection = input.db.collection("chat_messages");

  if (collection.insertMany) {
    await collection.insertMany(messages);
  } else {
    await Promise.all(messages.map((message) => collection.insertOne(message)));
  }

  if (input.releaseReport) {
    await input.db.collection("release_reports").insertOne({
      projectId: input.projectId,
      score: input.releaseReport.score,
      status: input.releaseReport.status,
      summary: input.releaseReport.summary,
      report: input.releaseReport,
      createdAt
    });
  }

  return {
    status: "saved" as const
  };
}

function isReleaseRequest(conversationId: string, message: string) {
  return conversationId === "release" || /\brelease|readiness|ship\b/i.test(message);
}

function isMemoryRequest(conversationId: string, message: string) {
  return conversationId === "memory" || /\bbug memory|mongodb|memory\b/i.test(message);
}

export function mapAgentChatError(error: unknown) {
  if (error instanceof IntegrationConfigurationError) {
    return {
      body: {
        error: "Connected project sources are not configured.",
        details: error.message,
        missing: error.missing
      },
      status: 409
    };
  }

  if (error instanceof z.ZodError) {
    return {
      body: {
        error: "Invalid chat request.",
        details: error.message
      },
      status: 400
    };
  }

  return {
    body: {
      error: "Agent chat backend failed.",
      details: error instanceof Error ? error.message : "Unknown error"
    },
    status: 500
  };
}
