export type FoundationStatus = {
  phaseName: string;
  phaseStatus: "complete" | "planned" | "blocked";
  goal: string;
  testingReadinessPercent: number;
  testingSummary: string;
  nextTasks: string[];
};

export function getFoundationStatus(): FoundationStatus {
  return {
    phaseName: "Phase 0: Project Foundation",
    phaseStatus: "complete",
    goal: "Create a testable TypeScript app scaffold before building agent workflows.",
    testingReadinessPercent: 100,
    testingSummary:
      "Foundation tests cover environment validation, file-upload reading, empty-state behavior, and safety defaults.",
    nextTasks: [
      "Seed MongoDB bug-memory records for the active project.",
      "Add a dedicated release report panel with score breakdown.",
      "Connect approved GitLab write actions after the read-only flow is stable."
    ]
  };
}
