import { describe, expect, it } from "vitest";
import { POST } from "@/app/api/release-readiness/route";

describe("POST /api/release-readiness", () => {
  it("returns a release-readiness report for uploaded files", async () => {
    const response = await POST(
      new Request("http://localhost/api/release-readiness", {
        method: "POST",
        body: JSON.stringify({
          files: [
            {
              path: "src/auth/session.ts",
              content: "export function getSession() { return null; }"
            }
          ]
        })
      })
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.score).toBe(90);
    expect(body.status).toBe("ready");
    expect(body.deductions[0].id).toBe("uploaded_risky_files_without_tests");
  });

  it("rejects malformed request bodies", async () => {
    const response = await POST(
      new Request("http://localhost/api/release-readiness", {
        method: "POST",
        body: JSON.stringify({
          files: [
            {
              path: "",
              content: "missing file path"
            }
          ]
        })
      })
    );

    expect(response.status).toBe(400);
  });

  it("rejects connected source requests when credentials are missing", async () => {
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
        new Request("http://localhost/api/release-readiness", {
          method: "POST",
          body: JSON.stringify({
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
