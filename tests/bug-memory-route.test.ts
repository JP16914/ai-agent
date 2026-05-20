import { describe, expect, it } from "vitest";
import {
  GET,
  POST
} from "@/app/api/bug-memory/route";

describe("bug-memory API", () => {
  it("requires a project id when listing memory records", async () => {
    const response = await GET(new Request("http://localhost/api/bug-memory"));
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error).toBe("projectId is required.");
  });

  it("requires MongoDB configuration before writing memory records", async () => {
    const originalMongoUri = process.env.MONGODB_URI;

    delete process.env.MONGODB_URI;

    try {
      const response = await POST(
        new Request("http://localhost/api/bug-memory", {
          method: "POST",
          body: JSON.stringify({
            title: "Payment webhook duplicate charge",
            severity: "critical",
            relatedFiles: ["src/payments/webhook.ts"]
          })
        })
      );
      const body = await response.json();

      expect(response.status).toBe(409);
      expect(body.error).toBe("MongoDB is not configured.");
    } finally {
      if (originalMongoUri === undefined) {
        delete process.env.MONGODB_URI;
      } else {
        process.env.MONGODB_URI = originalMongoUri;
      }
    }
  });
});
