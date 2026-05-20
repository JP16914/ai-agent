import { describe, expect, it, vi } from "vitest";
import type { ReleaseReadinessReport } from "@/lib/release-readiness";
import {
  GitLabReleaseReadinessSource,
  IntegrationConfigurationError,
  MongoDbReleaseMemorySource
} from "@/lib/project-sources";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json"
    }
  });
}

describe("GitLabReleaseReadinessSource", () => {
  it("maps real GitLab API records into release-readiness signals", async () => {
    const seenUrls: string[] = [];
    const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const headers = new Headers(init?.headers);

      seenUrls.push(url);
      expect(headers.get("PRIVATE-TOKEN")).toBe("read-token");

      if (url.endsWith("/issues?state=opened&per_page=100")) {
        return jsonResponse([
          {
            id: 11,
            title: "Critical checkout bug",
            state: "opened",
            labels: ["critical", "checkout"],
            due_date: "2026-05-18"
          }
        ]);
      }

      if (url.endsWith("/merge_requests?state=opened&per_page=20")) {
        return jsonResponse([
          {
            id: 42,
            iid: 7,
            title: "Update auth session",
            state: "opened"
          }
        ]);
      }

      if (url.endsWith("/merge_requests/7/approvals")) {
        return jsonResponse({
          approved: false
        });
      }

      if (url.endsWith("/merge_requests/7/changes")) {
        return jsonResponse({
          changes: [
            {
              new_path: "src/auth/session.ts"
            },
            {
              new_path: "tests/session.test.ts"
            }
          ]
        });
      }

      if (url.endsWith("/pipelines?per_page=20")) {
        return jsonResponse([
          {
            id: 88,
            status: "failed"
          }
        ]);
      }

      throw new Error(`Unexpected GitLab URL: ${url}`);
    }) as unknown as typeof fetch;

    const source = new GitLabReleaseReadinessSource({
      baseUrl: "https://gitlab.example.com",
      projectId: "group/project",
      readToken: "read-token",
      fetcher
    });

    const input = await source.readReleaseReadinessInput({
      currentDate: "2026-05-19"
    });

    expect(seenUrls[0]).toBe(
      "https://gitlab.example.com/api/v4/projects/group%2Fproject/issues?state=opened&per_page=100"
    );
    expect(input.currentDate).toBe("2026-05-19");
    expect(input.issues).toEqual([
      {
        id: 11,
        title: "Critical checkout bug",
        state: "opened",
        labels: ["critical", "checkout"],
        dueDate: "2026-05-18",
        severity: "critical"
      }
    ]);
    expect(input.mergeRequests).toEqual([
      {
        id: 42,
        title: "Update auth session",
        state: "opened",
        approved: false,
        changedFiles: ["src/auth/session.ts"],
        testFilesChanged: ["tests/session.test.ts"]
      }
    ]);
    expect(input.pipelines).toEqual([
      {
        id: 88,
        status: "failed"
      }
    ]);
  });

  it("refuses to read when GitLab credentials are incomplete", async () => {
    const source = new GitLabReleaseReadinessSource({
      baseUrl: "https://gitlab.example.com",
      projectId: "",
      readToken: "",
      fetcher: vi.fn() as unknown as typeof fetch
    });

    await expect(source.readReleaseReadinessInput()).rejects.toThrow(
      IntegrationConfigurationError
    );
  });
});

describe("MongoDbReleaseMemorySource", () => {
  it("maps unresolved MongoDB bug memory and saves release reports", async () => {
    const insertedReports: unknown[] = [];
    const collections = {
      bug_memory: [
        {
          projectId: "project-1",
          title: "Payment webhook double charges",
          severity: "critical",
          status: "open",
          relatedFiles: ["src/payments/webhook.ts"],
          preventionNote: "Add idempotency regression tests."
        },
        {
          projectId: "project-1",
          title: "Resolved profile typo",
          severity: "low",
          status: "resolved",
          relatedFiles: ["src/profile/page.tsx"]
        }
      ],
      release_reports: []
    };
    const db = {
      collection(name: keyof typeof collections) {
        return {
          find() {
            return {
              sort() {
                return this;
              },
              limit() {
                return this;
              },
              async toArray() {
                return collections[name];
              }
            };
          },
          async insertOne(document: unknown) {
            insertedReports.push(document);

            return {
              acknowledged: true,
              insertedId: "report-1"
            };
          }
        };
      }
    };
    const source = new MongoDbReleaseMemorySource(db);

    const input = await source.readReleaseReadinessInput("project-1");

    expect(input.issues).toEqual([
      {
        title: "Bug memory: Payment webhook double charges",
        state: "opened",
        labels: ["bug-memory", "severity::critical"],
        severity: "critical"
      }
    ]);
    expect(input.files).toEqual([
      {
        path: "src/payments/webhook.ts",
        content:
          "Known bug memory: Payment webhook double charges. Prevention: Add idempotency regression tests.",
        source: "mongodb"
      }
    ]);

    const report: ReleaseReadinessReport = {
      score: 90,
      status: "ready",
      summary: "Release readiness score is 90/100.",
      deductions: [],
      evidence: {
        filesAnalyzed: 0,
        connectedIssues: 0,
        connectedMergeRequests: 0,
        connectedPipelines: 0,
        riskyFiles: [],
        testFiles: [],
        deploymentFiles: []
      },
      recommendedActions: ["Keep CI passing."]
    };

    await source.saveReleaseReport({
      projectId: "project-1",
      report,
      createdAt: "2026-05-19T08:00:00.000Z"
    });

    expect(insertedReports).toHaveLength(1);
    expect(insertedReports[0]).toMatchObject({
      projectId: "project-1",
      score: 90,
      status: "ready",
      report,
      createdAt: "2026-05-19T08:00:00.000Z"
    });
  });
});
