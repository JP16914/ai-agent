import { describe, expect, it } from "vitest";
import { requiresApproval } from "@/lib/safety";

describe("agent safety rules", () => {
  it("allows read-only report generation without approval", () => {
    expect(requiresApproval("read_gitlab_issues")).toBe(false);
    expect(requiresApproval("read_mongodb_bug_memory")).toBe(false);
    expect(requiresApproval("generate_report")).toBe(false);
  });

  it("requires approval for GitLab writes", () => {
    expect(requiresApproval("create_gitlab_issue")).toBe(true);
    expect(requiresApproval("comment_on_merge_request")).toBe(true);
    expect(requiresApproval("bulk_update_gitlab_labels")).toBe(true);
  });
});
