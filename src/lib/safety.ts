export const safeReadActions = [
  "read_gitlab_issues",
  "read_gitlab_merge_requests",
  "read_gitlab_commits",
  "read_gitlab_pipelines",
  "read_mongodb_bug_memory",
  "read_mongodb_release_reports",
  "generate_report"
] as const;

export const writeActionsRequiringApproval = [
  "create_gitlab_issue",
  "update_gitlab_issue",
  "comment_on_merge_request",
  "assign_gitlab_issue",
  "close_gitlab_issue",
  "bulk_update_gitlab_labels"
] as const;

export type AgentAction =
  | (typeof safeReadActions)[number]
  | (typeof writeActionsRequiringApproval)[number];

export function requiresApproval(action: AgentAction): boolean {
  return writeActionsRequiringApproval.includes(
    action as (typeof writeActionsRequiringApproval)[number]
  );
}
