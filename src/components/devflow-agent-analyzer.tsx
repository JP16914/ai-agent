"use client";

import Image from "next/image";
import { ChangeEvent, FormEvent, useEffect, useRef, useState } from "react";
import type { AnalysisResult } from "@/app/api/analyze/route";
import type { DetectedIssue } from "@/lib/code-analyzer";

// ─── Types ────────────────────────────────────────────────────────

type StepState = "pending" | "running" | "done" | "error";

type Step = {
  id: string;
  icon: string;
  label: string;
  state: StepState;
  detail: string;
};

type HistoryItem = {
  id: string;
  projectUrl: string;
  owner: string;
  repo: string;
  timestamp: string;
  issuesCreated: number;
  testCoverage: number;
  filesAnalyzed: number;
};

// ─── Static data ─────────────────────────────────────────────────

const AUTHORS = [
  { name: "thien nguyen", role: "Product Lead",        image: "/author-thien.png" },
  { name: "phuoc nguyen", role: "Full-stack Engineer", image: "/author-phuoc.png" },
];

const NAV = [
  { id: "analyze", label: "AC", title: "Analyze Codebase"    },
  { id: "sprint",  label: "SP", title: "Sprint alignment"     },
  { id: "risk",    label: "CR", title: "Code-risk scan"       },
  { id: "memory",  label: "BM", title: "Bug memory"           },
  { id: "issues",  label: "AI", title: "Auto-created issues"  },
];

const STEPS: Step[] = [
  { id: "docs",    icon: "📖", label: "Reading project documentation", state: "pending", detail: "" },
  { id: "crawl",   icon: "📂", label: "Crawling entire codebase",      state: "pending", detail: "" },
  { id: "analyze", icon: "🔍", label: "Analyzing code for issues",     state: "pending", detail: "" },
  { id: "board",   icon: "📋", label: "Reading sprint board",          state: "pending", detail: "" },
  { id: "verify",  icon: "✅", label: "Verifying codebase alignment",  state: "pending", detail: "" },
  { id: "create",  icon: "🚀", label: "Creating GitHub issues",        state: "pending", detail: "" },
  { id: "save",    icon: "💾", label: "Saving analysis to MongoDB",    state: "pending", detail: "" },
];

const ISSUE_ICONS: Record<string, string> = {
  test_gap:    "🧪",
  security:    "🔐",
  complexity:  "🧩",
  code_smell:  "⚠️",
  performance: "⚡",
  dead_code:   "🗑️",
};

const TYPE_LABELS: Record<string, string> = {
  test_gap:    "Test Gap",
  security:    "Security",
  complexity:  "Complexity",
  code_smell:  "Code Smell",
  performance: "Performance",
  dead_code:   "Dead Code",
};

// ─── Component ───────────────────────────────────────────────────

export function DevFlowAgentAnalyzer() {
  const [tab,       setTab]       = useState<"analyze" | "history">("analyze");
  const [activeNav, setActiveNav] = useState("analyze");
  const [url,       setUrl]       = useState("");
  const [token,     setToken]     = useState("");
  const [running,   setRunning]   = useState(false);
  const [done,      setDone]      = useState(false);
  const [error,     setError]     = useState("");
  const [steps,     setSteps]     = useState<Step[]>(STEPS);
  const [result,    setResult]    = useState<AnalysisResult | null>(null);
  const [history,   setHistory]   = useState<HistoryItem[]>([]);

  const bodyRef = useRef<HTMLDivElement>(null);

  // Scroll progress into view as steps update
  useEffect(() => {
    if (running && bodyRef.current) {
      bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
    }
  }, [steps, running]);

  function updateStep(id: string, state: StepState, detail = "") {
    setSteps(prev =>
      prev.map(s => s.id === id ? { ...s, state, detail } : s)
    );
  }

  function reset() {
    setUrl(""); setToken(""); setRunning(false);
    setDone(false); setError(""); setResult(null);
    setSteps(STEPS);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!url.trim())   { setError("Please enter a project URL."); return; }
    if (!token.trim()) { setError("Please enter your GitHub / GitLab token."); return; }

    setError("");
    setResult(null);
    setSteps(STEPS);
    setRunning(true);
    setDone(false);

    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectUrl: url, token }),
      });

      if (!res.ok || !res.body) {
        throw new Error(`Server error: ${res.status}`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { value, done: streamDone } = await reader.read();
        if (streamDone) break;

        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split("\n\n");
        buffer = parts.pop() ?? "";

        for (const part of parts) {
          if (!part.startsWith("data: ")) continue;
          const payload = JSON.parse(part.slice(6)) as {
            type: string;
            id?: string;
            status?: StepState;
            detail?: string;
            data?: AnalysisResult;
            message?: string;
          };

          if (payload.type === "step" && payload.id) {
            updateStep(payload.id, payload.status ?? "running", payload.detail ?? "");
          } else if (payload.type === "result" && payload.data) {
            setResult(payload.data);
            setHistory(prev => [{
              id: crypto.randomUUID(),
              projectUrl: payload.data!.projectUrl,
              owner: payload.data!.owner,
              repo: payload.data!.repo,
              timestamp: payload.data!.timestamp,
              issuesCreated: payload.data!.issuesCreated,
              testCoverage: payload.data!.testCoverage,
              filesAnalyzed: payload.data!.filesAnalyzed,
            }, ...prev]);
          } else if (payload.type === "error") {
            throw new Error(payload.message ?? "Unknown error");
          }
        }
      }
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Analysis failed");
      setDone(false);
    } finally {
      setRunning(false);
    }
  }

  const statusLabel = running ? "Analyzing…" : done ? "Done" : error ? "Error" : "Ready";

  // ─── Render ────────────────────────────────────────────────────
  return (
    <div className="voxelShell">

      {/* ── Sidebar ──────────────────────────────────────────── */}
      <aside className="voxelSidebar">

        <div className="voxelLogo">
          <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
            <rect width="32" height="32" rx="8" fill="var(--accent)" />
            <path d="M8 16 L14 10 L20 16 L14 22Z" fill="white" opacity="0.9" />
            <path d="M14 10 L24 10 L24 22 L20 16Z" fill="white" opacity="0.55" />
          </svg>
          <div>
            <strong>DevFlow</strong>
            <span>AI Agent</span>
          </div>
        </div>

        <button className="newChatButton" onClick={reset}>
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
            <path d="M7 1v12M1 7h12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          New analysis
        </button>

        <div className="sidebarSection">
          <span className="sidebarEyebrow">Modules</span>
          <div className="conversationList">
            {NAV.map(item => (
              <button
                key={item.id}
                className="conversationButton"
                aria-current={activeNav === item.id ? "page" : undefined}
                onClick={() => setActiveNav(item.id)}
              >
                <span>{item.label}</span>
                <strong>{item.title}</strong>
              </button>
            ))}
          </div>
        </div>

        <div className="sidebarSection" style={{ marginTop: "auto" }}>
          <span className="sidebarEyebrow">Team</span>
          <div className="authorStack">
            {AUTHORS.map(a => (
              <div key={a.name} className="authorChip">
                <Image src={a.image} alt={a.name} width={44} height={44} className="authorAvatar" />
                <div>
                  <strong>{a.name}</strong>
                  <span>{a.role}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="sourceCard">
          <strong>Agent status</strong>
          <p style={{
            color: done ? "#059669" : error ? "#b91c1c" : running ? "#267b78" : undefined
          }}>
            {statusLabel}
          </p>
        </div>
      </aside>

      {/* ── Main ─────────────────────────────────────────────── */}
      <main className="voxelMain">

        <header className="voxelHeader">
          <div>
            <h1>Project Analysis</h1>
            <p>Submit a GitHub project URL — the agent reads and analyzes the real codebase</p>
          </div>
          <div className="headerActions">
            <div className="tabBar">
              <button className={`tabBtn${tab === "analyze" ? " tabActive" : ""}`}
                onClick={() => setTab("analyze")}>
                Analyze
              </button>
              <button className={`tabBtn${tab === "history" ? " tabActive" : ""}`}
                onClick={() => setTab("history")}>
                History
                {history.length > 0 && (
                  <span style={{
                    display: "inline-flex", alignItems: "center", justifyContent: "center",
                    minWidth: 18, height: 18, borderRadius: 99,
                    background: "var(--accent)", color: "var(--vx-ink)",
                    fontFamily: "var(--font-mono)", fontSize: 10, fontWeight: 700, padding: "0 4px",
                  }}>
                    {history.length}
                  </span>
                )}
              </button>
            </div>
            <div className={`statusPill${!running ? " isMuted" : ""}`}>
              {running ? "● Analyzing" : statusLabel}
            </div>
          </div>
        </header>

        <div className="analyzerBody" ref={bodyRef}>

          {/* ── Analyze tab ──────────────────────────────────── */}
          {tab === "analyze" && (
            <>
              {/* ── Form (idle) ── */}
              {!running && !done && !error && (
                <form onSubmit={handleSubmit} className="fadeIn">
                  <div className="inputCard">
                    <div className="inputCardHero">
                      <div className="inputCardIcon">
                        <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
                          <circle cx="14" cy="14" r="8" stroke="white" strokeWidth="2" />
                          <path d="M14 10v4l3 3" stroke="white" strokeWidth="2"
                            strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </div>
                      <h2>Autonomous Code Analysis</h2>
                      <p>
                        Paste a GitHub URL. The agent reads your README, crawls every code file,
                        detects real problems, and creates GitHub issues — automatically.
                      </p>
                    </div>

                    <div className="formGroup">
                      <label className="formLabel">GitHub Repository URL</label>
                      <input
                        type="url"
                        className="formInput"
                        placeholder="https://github.com/my-team/my-app"
                        value={url}
                        onChange={(e: ChangeEvent<HTMLInputElement>) => {
                          setUrl(e.target.value); setError("");
                        }}
                      />
                    </div>

                    <div className="formGroup">
                      <label className="formLabel">GitHub Token</label>
                      <input
                        type="password"
                        className="formInput"
                        placeholder="ghp_xxxxxxxxxxxxxxxxxxxx"
                        value={token}
                        onChange={(e: ChangeEvent<HTMLInputElement>) => {
                          setToken(e.target.value); setError("");
                        }}
                      />
                      <p className="formHint">
                        Need <code>repo</code> scope to read private repos.
                        Add <code>issues: write</code> to auto-create GitHub issues.
                        Token is never stored.&nbsp;
                        <a
                          href="https://github.com/settings/tokens/new"
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ color: "var(--link)" }}
                        >
                          Get a token →
                        </a>
                      </p>
                    </div>

                    {error && (
                      <div className="formError">
                        <span>⚠</span> {error}
                      </div>
                    )}

                    <button type="submit" className="primaryBtn" disabled={running}>
                      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                        <path d="M8 1a7 7 0 100 14A7 7 0 008 1zm3.5 7.5l-5 3V5.5l5 3z" fill="currentColor" />
                      </svg>
                      Start real analysis
                    </button>

                    {/* Steps preview */}
                    <div style={{
                      marginTop: 20, borderTop: "1px solid var(--border)",
                      paddingTop: 16, display: "grid", gap: 8,
                    }}>
                      <p style={{
                        margin: 0, fontFamily: "var(--font-mono)", fontSize: 10,
                        fontWeight: 700, textTransform: "uppercase",
                        letterSpacing: "0.06em", color: "var(--fg-subtle)",
                      }}>
                        What the agent will do
                      </p>
                      {STEPS.map(s => (
                        <div key={s.id} style={{
                          display: "flex", alignItems: "center", gap: 10,
                          fontSize: 13, color: "var(--fg-muted)",
                        }}>
                          <span style={{ fontSize: 16 }}>{s.icon}</span>
                          {s.label}
                        </div>
                      ))}
                    </div>
                  </div>
                </form>
              )}

              {/* ── Progress (running or done) ── */}
              {(running || done || error) && (
                <div className="progressCard fadeIn">
                  <h3>
                    {done  ? "Analysis complete ✓" :
                     error ? "Analysis failed" :
                             "Agent is working…"}
                  </h3>
                  <p>{url}</p>

                  <div className="stepList">
                    {steps.map(step => (
                      <div key={step.id} className="stepRow">
                        <div className={`stepDot ${step.state}`}>
                          {step.state === "done"  ? "✓" :
                           step.state === "error" ? "✕" :
                           step.state === "running" ? step.icon : "○"}
                        </div>
                        <div className="stepContent">
                          <span className={`stepLabel ${step.state}`}>{step.label}</span>
                          {step.detail && (
                            <span style={{
                              fontFamily: "var(--font-mono)", fontSize: 11,
                              color: step.state === "done" ? "#059669" : "var(--fg-muted)",
                            }}>
                              {step.detail}
                            </span>
                          )}
                          <div className="stepBar">
                            <div className={`stepBarFill${step.state === "done" ? " done" : ""}`}
                              style={{
                                width:
                                  step.state === "done"    ? "100%" :
                                  step.state === "running" ? "55%"  : "0%",
                              }}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* ── Error retry ── */}
              {error && !running && (
                <div className="fadeIn" style={{ maxWidth: 680, margin: "0 auto" }}>
                  <div className="formError" style={{ marginBottom: 12 }}>
                    <span>⚠</span> {error}
                  </div>
                  <button className="ghostBtn" onClick={reset}>← Try again</button>
                </div>
              )}

              {/* ── Real results ── */}
              {result && done && (
                <>
                  {/* Summary banner */}
                  {result.projectSummary && (
                    <div className="fadeIn" style={{
                      maxWidth: 680, margin: "0 auto",
                      background: "rgba(255,255,255,0.55)",
                      border: "1px solid var(--border)", borderRadius: 14,
                      padding: "14px 18px", fontSize: 13, color: "var(--fg-muted)",
                      fontStyle: "italic", boxShadow: "var(--shadow-1)",
                    }}>
                      <strong style={{ fontStyle: "normal", color: "var(--fg)", marginRight: 6 }}>
                        📌 {result.owner}/{result.repo}:
                      </strong>
                      {result.projectSummary}
                    </div>
                  )}

                  {/* Stats */}
                  <div className="statsRow fadeIn">
                    {[
                      { label: "Files analyzed", value: String(result.filesAnalyzed) },
                      { label: "Lines of code",  value: `${(result.linesOfCode / 1000).toFixed(1)}k` },
                      { label: "Test coverage",  value: `${result.testCoverage}%` },
                      { label: "Issues created", value: String(result.issuesCreated), accent: true },
                    ].map(s => (
                      <div key={s.label} className={`statCard${s.accent ? " accent" : ""}`}>
                        <div className="statValue">{s.value}</div>
                        <div className="statLabel">{s.label}</div>
                      </div>
                    ))}
                  </div>

                  {/* Write-access notice */}
                  {!result.canCreateIssues && result.detectedIssues.length > 0 && (
                    <div className="fadeIn" style={{
                      maxWidth: 680, margin: "0 auto",
                      background: "rgba(245,158,11,0.08)",
                      border: "1px solid rgba(245,158,11,0.3)",
                      borderRadius: 14, padding: "14px 18px", fontSize: 13,
                    }}>
                      <strong style={{ color: "#92400e" }}>⚠ Read-only token</strong>
                      <span style={{ color: "var(--fg-muted)", marginLeft: 6 }}>
                        Issues were detected but not created on GitHub.
                        Re-run with a token that has <code>repo</code> write scope to auto-create them.
                      </span>
                    </div>
                  )}

                  {/* Detected issues */}
                  {result.detectedIssues.length > 0 ? (
                    <div className="issueList fadeIn">
                      <h3 className="issueListHeader">
                        {result.issuesCreated > 0
                          ? `${result.detectedIssues.length} issues found · ${result.issuesCreated} created on GitHub`
                          : `${result.detectedIssues.length} issues found in real codebase`}
                      </h3>
                      {result.detectedIssues.map((issue: DetectedIssue) => (
                        <div key={issue.id} className="issueCard">
                          <div className={`issueTypeIcon ${issue.severity}`}>
                            {ISSUE_ICONS[issue.type] ?? "🔎"}
                          </div>
                          <div className="issueCardBody">
                            <h4>{issue.title}</h4>
                            <p>{issue.description}</p>
                            <div className="issueCardMeta">
                              <span className="metaTag">{TYPE_LABELS[issue.type] ?? issue.type}</span>
                              <span className="metaTag">📄 {issue.file}</span>
                              {issue.line && <span className="metaTag">line {issue.line}</span>}
                            </div>
                            <p style={{
                              margin: "6px 0 0", fontSize: 12,
                              color: "var(--fg-subtle)", fontStyle: "italic",
                            }}>
                              💡 {issue.suggestion}
                            </p>
                          </div>
                          <div className={`severityBadge ${issue.severity}`}>
                            {issue.severity.toUpperCase()}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="fadeIn" style={{
                      maxWidth: 680, margin: "0 auto",
                      background: "rgba(52,211,153,0.08)",
                      border: "1px solid rgba(52,211,153,0.3)",
                      borderRadius: 14, padding: "20px 24px", textAlign: "center",
                    }}>
                      <p style={{ margin: 0, fontSize: 15, color: "#059669", fontWeight: 700 }}>
                        🎉 No issues detected!
                      </p>
                      <p style={{ margin: "6px 0 0", color: "var(--fg-muted)", fontSize: 13 }}>
                        This codebase looks clean based on the rules we checked.
                      </p>
                    </div>
                  )}

                  {/* Created issue links */}
                  {result.issueLinks.length > 0 && (
                    <div className="createdPanel fadeIn">
                      <h3>🎉 Created on GitHub · {result.owner}/{result.repo}</h3>
                      <p>
                        {result.issueLinks.length} issue(s) were automatically created.
                        No approval was needed.
                      </p>
                      {result.issueLinks.map((link, i) => (
                        <a key={i} href={link} target="_blank" rel="noopener noreferrer"
                          className="issueLink">
                          →&nbsp;
                          <strong>{result.detectedIssues[i]?.title ?? link}</strong>
                        </a>
                      ))}
                    </div>
                  )}

                  {/* Next steps */}
                  <div className="nextSteps fadeIn">
                    <h3>📋 Next steps</h3>
                    <ul>
                      <li><span>✅</span> Review the issues above — all based on real code</li>
                      {result.issuesCreated > 0
                        ? <li><span>📌</span> Issues are live on your GitHub repo — assign them to your team</li>
                        : <li><span>🔑</span> Add <code>repo</code> write scope to your token so issues auto-create</li>}
                      <li><span>💻</span> Fix the issues and push commits</li>
                      <li><span>🔄</span> Submit the same URL again — the agent will detect fixes and close issues</li>
                    </ul>
                  </div>

                  <button className="ghostBtn fadeIn"
                    style={{ maxWidth: 680, margin: "0 auto" }}
                    onClick={reset}>
                    ← Analyze another project
                  </button>
                </>
              )}
            </>
          )}

          {/* ── History tab ───────────────────────────────────── */}
          {tab === "history" && (
            history.length === 0 ? (
              <div className="historyEmpty fadeIn">
                <strong>No analyses yet</strong>
                Switch to the Analyze tab, submit a real project URL, and results will appear here.
              </div>
            ) : (
              <div className="historyList fadeIn">
                <p style={{ maxWidth: 680, margin: "0 auto 12px",
                  fontFamily: "var(--font-mono)", fontSize: 11,
                  color: "var(--fg-subtle)", textTransform: "uppercase",
                  letterSpacing: "0.06em" }}>
                  {history.length} analysis run(s) this session
                </p>
                {history.map(item => (
                  <div key={item.id} className="historyCard">
                    <div>
                      <div className="historyCardUrl">
                        {item.owner}/{item.repo}
                      </div>
                      <div className="historyCardTime">
                        {new Date(item.timestamp).toLocaleString()}
                        &nbsp;·&nbsp;{item.filesAnalyzed} files
                      </div>
                    </div>
                    <div className="historyCardStats">
                      <strong>
                        {item.issuesCreated > 0
                          ? `${item.issuesCreated} issues created`
                          : "0 issues created"}
                      </strong>
                      <span>{item.testCoverage}% test coverage</span>
                    </div>
                  </div>
                ))}
              </div>
            )
          )}

        </div>
      </main>
    </div>
  );
}
