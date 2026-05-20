import { NextResponse } from "next/server";
import { z } from "zod";
import { validateEnv } from "@/lib/env";
import {
  getMongoDatabase,
  MongoDbConfigurationError
} from "@/lib/mongodb";

const bugMemoryWriteSchema = z.object({
  projectId: z.string().trim().min(1).optional(),
  title: z.string().trim().min(1),
  severity: z
    .enum(["low", "medium", "high", "critical"])
    .default("medium"),
  status: z
    .enum(["open", "in_progress", "resolved", "closed"])
    .default("open"),
  relatedFiles: z.array(z.string().trim().min(1)).default([]),
  preventionNote: z.string().trim().optional()
});

export async function GET(request: Request) {
  try {
    const env = validateEnv();
    const url = new URL(request.url);
    const projectId = url.searchParams.get("projectId")?.trim();

    if (!projectId) {
      return NextResponse.json(
        {
          error: "projectId is required."
        },
        {
          status: 400
        }
      );
    }

    const db = await getMongoDatabase({
      uri: env.MONGODB_URI,
      dbName: env.MONGODB_DB_NAME
    });
    const records = await db
      .collection("bug_memory")
      .find({
        projectId
      })
      .sort({
        createdAt: -1
      })
      .limit(100)
      .toArray();

    return NextResponse.json({
      records: records.map(serializeMongoRecord)
    });
  } catch (error) {
    return mapBugMemoryError(error);
  }
}

export async function POST(request: Request) {
  try {
    const env = validateEnv();
    const body = bugMemoryWriteSchema.parse(await request.json());
    const projectId = body.projectId ?? env.GITLAB_PROJECT_ID ?? "local-devflow-agent";
    const now = new Date().toISOString();
    const db = await getMongoDatabase({
      uri: env.MONGODB_URI,
      dbName: env.MONGODB_DB_NAME
    });
    const document = {
      projectId,
      title: body.title,
      severity: body.severity,
      status: body.status,
      relatedFiles: body.relatedFiles,
      preventionNote: body.preventionNote,
      createdAt: now,
      updatedAt: now
    };
    const result = await db.collection("bug_memory").insertOne(document);

    return NextResponse.json(
      {
        record: {
          id: result.insertedId.toString(),
          ...document
        }
      },
      {
        status: 201
      }
    );
  } catch (error) {
    return mapBugMemoryError(error);
  }
}

function mapBugMemoryError(error: unknown) {
  if (error instanceof MongoDbConfigurationError) {
    return NextResponse.json(
      {
        error: "MongoDB is not configured.",
        details: error.message,
        missing: error.missing
      },
      {
        status: 409
      }
    );
  }

  if (error instanceof z.ZodError) {
    return NextResponse.json(
      {
        error: "Invalid bug-memory request.",
        details: error.message
      },
      {
        status: 400
      }
    );
  }

  return NextResponse.json(
    {
      error: "Bug-memory backend failed.",
      details: error instanceof Error ? error.message : "Unknown error"
    },
    {
      status: 500
    }
  );
}

function serializeMongoRecord(record: Record<string, unknown>) {
  const { _id: id, ...rest } = record;

  return {
    id: typeof id === "object" && id !== null ? id.toString() : id,
    ...rest
  };
}
