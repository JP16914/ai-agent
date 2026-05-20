/**
 * @vitest-environment jsdom
 */
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DevFlowAgentChat } from "@/components/devflow-agent-chat";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("DevFlowAgentChat", () => {
  it("renders the agent chat layout without invented project data", () => {
    render(<DevFlowAgentChat />);

    expect(screen.getByText("Voxel AI")).toBeTruthy();
    expect(screen.getAllByText("DevFlow Agent").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Release readiness command").length)
      .toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: /New release check/ }))
      .toBeTruthy();
    expect(screen.getByText("thien nguyen")).toBeTruthy();
    expect(screen.getByText("phuoc nguyen")).toBeTruthy();
    expect(screen.getAllByText("Release readiness").length)
      .toBeGreaterThan(0);
    expect(screen.getAllByText("0 files read").length).toBeGreaterThan(0);
    expect(screen.queryByText(/I will not invent issues/)).toBeNull();
    expect(screen.queryByText(/Upload project files or ask/)).toBeNull();
    expect(screen.getByLabelText("Message DevFlow Agent")).toBeTruthy();
  });

  it("shows the Voxel AI typing state after a developer task starts", () => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
    render(<DevFlowAgentChat />);

    fireEvent.change(screen.getByLabelText("Message DevFlow Agent"), {
      target: {
        value: "Implement the upload flow"
      }
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    expect(screen.getByText("Implement the upload flow")).toBeTruthy();
    expect(screen.getByText("Thinking")).toBeTruthy();
    expect(screen.getByLabelText("DevFlow Agent is thinking")).toBeTruthy();
  });

  it("reads uploaded files and shows them as project context", async () => {
    render(<DevFlowAgentChat />);

    const file = new File(
      ["# Release notes\nAdd tests first."],
      "release-notes.md",
      {
        type: "text/markdown"
      }
    );
    const input = document.querySelector<HTMLInputElement>("#file-upload");

    expect(input).not.toBeNull();

    await act(async () => {
      fireEvent.change(input as HTMLInputElement, {
        target: {
          files: [file]
        }
      });
    });

    expect(await screen.findByText("release-notes.md - 2 lines")).toBeTruthy();
    expect(await screen.findByText(/context: release-notes.md/)).toBeTruthy();
    expect(await screen.findByText(/I read 1 file/))
      .toBeTruthy();
  });

  it("adds a user message and simulated agent reply", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          reply:
            "Backend is running. Add uploaded project files or configure connected sources."
        })
      })
    );
    render(<DevFlowAgentChat />);

    fireEvent.change(screen.getByLabelText("Message DevFlow Agent"), {
      target: {
        value: "Check release readiness"
      }
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    expect(screen.getByText("Check release readiness")).toBeTruthy();

    expect(
      await screen.findByText(/Backend is running/)
    ).toBeTruthy();
  });

  it("uses the release-readiness API after files are uploaded", async () => {
    render(<DevFlowAgentChat />);

    const file = new File(
      ["export function handleWebhook() { return true; }"],
      "src-payments-webhook.ts",
      {
        type: "text/typescript"
      }
    );
    const input = document.querySelector<HTMLInputElement>("#file-upload");

    await act(async () => {
      fireEvent.change(input as HTMLInputElement, {
        target: {
          files: [file]
        }
      });
    });
    await screen.findByText("src-payments-webhook.ts - 1 lines");

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        reply:
          "Release readiness from uploaded files (src-payments-webhook.ts): 90/100, status ready. Top risk: Uploaded risky files without tests (-10). Next: Add matching tests.",
        releaseReport: {
          score: 90,
          status: "ready",
          deductions: [
            {
              label: "Uploaded risky files without tests",
              points: 10,
              recommendation: "Add matching tests."
            }
          ]
        }
      })
    });
    vi.stubGlobal("fetch", fetchMock);

    fireEvent.change(screen.getByLabelText("Message DevFlow Agent"), {
      target: {
        value: "Check release readiness"
      }
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    expect(
      await screen.findByText(/Release readiness from uploaded files/)
    ).toBeTruthy();

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/chat",
      expect.objectContaining({
        method: "POST"
      })
    );
    expect(screen.getByText(/90\/100, status ready/)).toBeTruthy();
  });
});
