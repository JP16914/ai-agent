import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { DevFlowAgentAnalyzer } from "@/components/devflow-agent-analyzer";

describe("DevFlowAgentAnalyzer", () => {
  it("renders the project analysis interface", () => {
    render(<DevFlowAgentAnalyzer />);
    const heading = screen.getByText(/Project Analysis/i);
    expect(heading).toBeTruthy();
  });

  it("renders the DevFlow Agent title", () => {
    render(<DevFlowAgentAnalyzer />);
    const title = screen.getByText(/DevFlow Agent/i);
    expect(title).toBeTruthy();
  });

  it("shows project URL input field", () => {
    render(<DevFlowAgentAnalyzer />);
    const input = screen.getByPlaceholderText(/https:\/\/github.com/i);
    expect(input).toBeTruthy();
  });

  it("shows GitHub/GitLab token input field", () => {
    render(<DevFlowAgentAnalyzer />);
    const input = screen.getByPlaceholderText(/ghp_xxxx or glpat_xxxx/i);
    expect(input).toBeTruthy();
  });

  it("shows analyze button", () => {
    render(<DevFlowAgentAnalyzer />);
    const button = screen.getByRole("button", { name: /Analyze Project/i });
    expect(button).toBeTruthy();
  });

  it("shows error message when submitting without URL", async () => {
    render(<DevFlowAgentAnalyzer />);
    const button = screen.getByRole("button", { name: /Analyze Project/i });
    fireEvent.click(button);

    await waitFor(() => {
      const error = screen.queryByText(/Please enter a project URL/i);
      expect(error).toBeTruthy();
    });
  });

  it("shows error message when submitting without token", async () => {
    render(<DevFlowAgentAnalyzer />);
    const urlInput = screen.getByPlaceholderText(/https:\/\/github.com/i) as HTMLInputElement;
    fireEvent.change(urlInput, {
      target: { value: "https://github.com/example/repo" }
    });

    const button = screen.getByRole("button", { name: /Analyze Project/i });
    fireEvent.click(button);

    await waitFor(() => {
      const error = screen.queryByText(/Please enter your GitHub\/GitLab token/i);
      expect(error).toBeTruthy();
    });
  });

  it("shows analysis tabs (Analyze and History)", () => {
    render(<DevFlowAgentAnalyzer />);
    const analyzeTab = screen.getAllByRole("button").find(btn => btn.textContent?.includes("Analyze"));
    const historyTab = screen.getAllByRole("button").find(btn => btn.textContent?.includes("History"));
    expect(analyzeTab).toBeTruthy();
    expect(historyTab).toBeTruthy();
  });

  it("displays team members in sidebar", () => {
    render(<DevFlowAgentAnalyzer />);
    expect(screen.getByText(/thien nguyen/i)).toBeTruthy();
    expect(screen.getByText(/phuoc nguyen/i)).toBeTruthy();
  });

  it("displays autonomous workflow description", () => {
    render(<DevFlowAgentAnalyzer />);
    const desc = screen.getByText(/Submit a GitHub or GitLab project URL for autonomous code analysis/i);
    expect(desc).toBeTruthy();
  });

  it("renders input form with correct labels", () => {
    render(<DevFlowAgentAnalyzer />);
    expect(screen.getByText(/Project URL/i)).toBeTruthy();
    expect(screen.getByText(/GitHub \/ GitLab Token/i)).toBeTruthy();
  });
});
