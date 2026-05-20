import { describe, expect, it } from "vitest";
import { analyzeReleaseReadiness } from "@/lib/release-readiness";

describe("analyzeReleaseReadiness", () => {
  it("does not invent a score when no project context is provided", () => {
    const report = analyzeReleaseReadiness({});

    expect(report.score).toBeNull();
    expect(report.status).toBe("needs_context");
    expect(report.deductions).toHaveLength(0);
    expect(report.recommendedActions).toContain(
      "Upload project files or connect GitLab/MongoDB before scoring release readiness."
    );
  });

  it("deducts for connected release blockers deterministically", () => {
    const report = analyzeReleaseReadiness({
      currentDate: "2026-05-18",
      issues: [
        {
          title: "Critical checkout bug",
          state: "opened",
          labels: ["critical", "checkout"],
          dueDate: "2026-05-17"
        }
      ],
      mergeRequests: [
        {
          title: "Update payment webhook",
          state: "opened",
          approved: false,
          changedFiles: ["server/routes/webhook.ts"],
          testFilesChanged: []
        }
      ],
      pipelines: [
        {
          status: "failed"
        }
      ],
      checklist: {
        hasRollbackPlan: false,
        deploymentDocsCurrent: false
      }
    });

    expect(report.score).toBe(30);
    expect(report.status).toBe("not_ready");
    expect(report.deductions.map((deduction) => deduction.id)).toEqual([
      "open_critical_issues",
      "failed_pipelines",
      "unreviewed_merge_requests",
      "risky_merge_requests_without_tests",
      "overdue_issues",
      "missing_rollback_plan",
      "outdated_deployment_docs"
    ]);
  });

  it("scores uploaded project files without relying on fake repo data", () => {
    const report = analyzeReleaseReadiness({
      files: [
        {
          path: "src/payments/webhook.ts",
          content: "export function handleWebhook() { return true; }"
        },
        {
          path: ".gitlab-ci.yml",
          content: "deploy-production:\n  script: npm run deploy"
        }
      ]
    });

    expect(report.score).toBe(75);
    expect(report.status).toBe("mostly_ready");
    expect(report.evidence.filesAnalyzed).toBe(2);
    expect(report.evidence.riskyFiles).toContain("src/payments/webhook.ts");
    expect(report.deductions.map((deduction) => deduction.id)).toEqual([
      "uploaded_risky_files_without_tests",
      "uploaded_deployment_without_rollback",
      "uploaded_deployment_without_docs"
    ]);
  });

  it("does not deduct missing tests when uploaded tests cover risky files", () => {
    const report = analyzeReleaseReadiness({
      files: [
        {
          path: "src/payments/webhook.ts",
          content: "export function handleWebhook() { return true; }"
        },
        {
          path: "tests/webhook.test.ts",
          content: "it('handles duplicate webhooks', () => {})"
        }
      ]
    });

    expect(report.score).toBe(100);
    expect(report.status).toBe("ready");
    expect(report.evidence.testFiles).toContain("tests/webhook.test.ts");
    expect(report.deductions).toHaveLength(0);
  });
});
