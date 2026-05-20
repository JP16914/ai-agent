import { NextResponse } from "next/server";
import { z } from "zod";
import { validateEnv } from "@/lib/env";
import {
  IntegrationConfigurationError,
  IntegrationReadError,
  mergeReleaseReadinessInputs,
  readConnectedReleaseReadinessInput
} from "@/lib/project-sources";
import {
  analyzeReleaseReadiness,
  releaseReadinessInputSchema
} from "@/lib/release-readiness";

const releaseReadinessRequestSchema = releaseReadinessInputSchema.extend({
  useConnectedSources: z.boolean().default(false)
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const requestInput = releaseReadinessRequestSchema.parse(body);
    let input = releaseReadinessInputSchema.parse(requestInput);

    if (requestInput.useConnectedSources) {
      const env = validateEnv();
      const connectedInput = await readConnectedReleaseReadinessInput({
        gitLabBaseUrl: env.GITLAB_BASE_URL,
        gitLabProjectId: env.GITLAB_PROJECT_ID,
        gitLabReadToken: env.GITLAB_READ_TOKEN,
        mongoDbUri: env.MONGODB_URI,
        mongoDbName: env.MONGODB_DB_NAME,
        currentDate: requestInput.currentDate
      });

      input = mergeReleaseReadinessInputs(input, connectedInput);
    }

    const report = analyzeReleaseReadiness(input);

    return NextResponse.json(report);
  } catch (error) {
    if (error instanceof IntegrationConfigurationError) {
      return NextResponse.json(
        {
          error: "Connected project sources are not configured.",
          details: error.message,
          missing: error.missing
        },
        {
          status: 409
        }
      );
    }

    if (error instanceof IntegrationReadError) {
      return NextResponse.json(
        {
          error: "Connected project source read failed.",
          details: error.message
        },
        {
          status: 502
        }
      );
    }

    return NextResponse.json(
      {
        error: "Invalid release-readiness request.",
        details: error instanceof Error ? error.message : "Unknown error"
      },
      {
        status: 400
      }
    );
  }
}
