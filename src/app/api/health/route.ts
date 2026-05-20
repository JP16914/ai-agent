import { NextResponse } from "next/server";
import { validateEnv } from "@/lib/env";
import { getFoundationStatus } from "@/lib/foundation-status";

export function GET() {
  const env = validateEnv();

  return NextResponse.json({
    ok: true,
    service: "devflow-agent",
    integrations: {
      gitLabReadConfigured: Boolean(env.GITLAB_PROJECT_ID && env.GITLAB_READ_TOKEN),
      mongoDbConfigured: Boolean(env.MONGODB_URI),
      writeApprovalRequired: env.AGENT_REQUIRE_WRITE_APPROVAL
    },
    foundation: getFoundationStatus()
  });
}
