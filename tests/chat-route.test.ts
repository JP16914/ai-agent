import { describe, expect, it } from "vitest";
import { POST } from "@/app/api/chat/route";

describe("POST /api/chat", () => {
  it("answers release-readiness requests through the backend", async () => {
    const originalMongoUri = process.env.MONGODB_URI;

    delete process.env.MONGODB_URI;

    try {
      const response = await POST(
        new Request("http://localhost/api/chat", {
          method: "POST",
          body: JSON.stringify({
            conversationId: "release",
            message: "Check release readiness",
            files: [
              {
                path: "src/payments/webhook.ts",
                content: "export function webhook() { return true; }"
              }
            ]
          })
        })
      );
      const body = await response.json();

      expect(response.status).toBe(200);
      expect(body.reply).toContain("Release readiness score is");
      expect(body.releaseReport.score).toBe(90);
      expect(body.persistence).toEqual({
        status: "skipped",
        reason: "MONGODB_URI is not configured."
      });
    } finally {
      restoreEnvValue("MONGODB_URI", originalMongoUri);
    }
  });

  it("reports missing connected-source configuration", async () => {
    const originalEnv = {
      GITLAB_PROJECT_ID: process.env.GITLAB_PROJECT_ID,
      GITLAB_READ_TOKEN: process.env.GITLAB_READ_TOKEN,
      MONGODB_URI: process.env.MONGODB_URI
    };

    delete process.env.GITLAB_PROJECT_ID;
    delete process.env.GITLAB_READ_TOKEN;
    delete process.env.MONGODB_URI;

    try {
      const response = await POST(
        new Request("http://localhost/api/chat", {
          method: "POST",
          body: JSON.stringify({
            conversationId: "release",
            message: "Use connected sources",
            useConnectedSources: true
          })
        })
      );
      const body = await response.json();

      expect(response.status).toBe(409);
      expect(body.error).toBe("Connected project sources are not configured.");
    } finally {
      restoreEnvValue("GITLAB_PROJECT_ID", originalEnv.GITLAB_PROJECT_ID);
      restoreEnvValue("GITLAB_READ_TOKEN", originalEnv.GITLAB_READ_TOKEN);
      restoreEnvValue("MONGODB_URI", originalEnv.MONGODB_URI);
    }
  });
});

function restoreEnvValue(key: string, value: string | undefined) {
  if (value === undefined) {
    delete process.env[key];
    return;
  }

  process.env[key] = value;
}
