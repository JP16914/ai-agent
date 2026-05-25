/**
 * POST /api/analyze
 *
 * Streams Server-Sent Events so the UI updates in real time as each
 * analysis step completes. No mock data — every metric comes from the
 * actual GitHub repo.
 *
 * SSE event shapes:
 *   { type: "step",   id: string, status: "running" | "done", detail?: string }
 *   { type: "result", data: AnalysisResult }
 *   { type: "error",  message: string }
 */

import {
  parseGitHubUrl,
  fetchRepoMeta,
  fetchFullTree,
  readCodeFiles,
  readDocFiles,
  fetchExistingIssues,
  createGitHubIssue,
  formatIssueBody,
} from "@/lib/github-client";
import {
  analyzeCodebase,
  calculateTestCoverage,
  extractProjectSummary,
  type DetectedIssue,
} from "@/lib/code-analyzer";

// ─── Types ────────────────────────────────────────────────────────

export type AnalysisResult = {
  owner: string;
  repo: string;
  projectUrl: string;
  projectSummary: string;
  filesAnalyzed: number;
  linesOfCode: number;
  testCoverage: number;
  detectedIssues: DetectedIssue[];
  issuesCreated: number;
  issueLinks: string[];
  canCreateIssues: boolean;
  timestamp: string;
};

// ─── SSE helper ───────────────────────────────────────────────────

function enc(obj: unknown) {
  return `data: ${JSON.stringify(obj)}\n\n`;
}

// ─── Route ───────────────────────────────────────────────────────

export async function POST(req: Request) {
  const { projectUrl, token } = (await req.json()) as {
    projectUrl: string;
    token: string;
  };

  const stream = new TransformStream<string, string>();
  const writer = stream.writable.getWriter();

  async function send(obj: unknown) {
    await writer.write(enc(obj));
  }

  // Run the analysis pipeline in the background so we can return
  // the streaming response immediately.
  (async () => {
    try {
      // ── Validate URL ──────────────────────────────────────────
      const parsed = parseGitHubUrl(projectUrl);
      if (!parsed) {
        await send({ type: "error", message: "Invalid GitHub URL. Use https://github.com/owner/repo" });
        await writer.close();
        return;
      }
      const { owner, repo } = parsed;

      // ── Step 1: Read project documentation ───────────────────
      await send({ type: "step", id: "docs", status: "running" });
      const [_repoMeta, tree] = await Promise.all([
        fetchRepoMeta(owner, repo, token),
        fetchFullTree(owner, repo, token),
      ]);
      const docs = await readDocFiles(owner, repo, token, tree);
      const projectSummary = extractProjectSummary(docs);
      await send({ type: "step", id: "docs", status: "done", detail: `${docs.length} doc file(s) read` });

      // ── Step 2: Crawl codebase ────────────────────────────────
      await send({ type: "step", id: "crawl", status: "running" });
      const codeFiles = await readCodeFiles(owner, repo, token, tree, 80);
      const linesOfCode = codeFiles.reduce((s, f) => s + f.lines, 0);
      await send({
        type: "step", id: "crawl", status: "done",
        detail: `${codeFiles.length} files · ${(linesOfCode / 1000).toFixed(1)}k lines`,
      });

      // ── Step 3: Analyze code ──────────────────────────────────
      await send({ type: "step", id: "analyze", status: "running" });
      const detectedIssues = analyzeCodebase(codeFiles);
      const testCoverage = calculateTestCoverage(codeFiles);
      await send({
        type: "step", id: "analyze", status: "done",
        detail: `${detectedIssues.length} issues found · ${testCoverage}% coverage`,
      });

      // ── Step 4: Read sprint board ─────────────────────────────
      await send({ type: "step", id: "board", status: "running" });
      const existingIssues = await fetchExistingIssues(owner, repo, token);
      await send({
        type: "step", id: "board", status: "done",
        detail: `${existingIssues.length} open issue(s) on repo`,
      });

      // ── Step 5: Verify alignment ──────────────────────────────
      await send({ type: "step", id: "verify", status: "running" });
      // Check how many existing issues relate to code paths
      const relatedIssueCount = existingIssues.filter(i =>
        detectedIssues.some(d =>
          i.title.toLowerCase().includes(d.file.split("/").pop()?.toLowerCase() ?? "")
        )
      ).length;
      await send({
        type: "step", id: "verify", status: "done",
        detail: `${relatedIssueCount} sprint issue(s) overlap detected code problems`,
      });

      // ── Step 6: Create GitHub issues ──────────────────────────
      await send({ type: "step", id: "create", status: "running" });

      const topIssues = detectedIssues
        .filter(i => i.severity === "high" || i.severity === "medium")
        .slice(0, 5);

      const createdIssues: Array<{ number: number; url: string }> = [];
      let canCreateIssues = true;

      for (const issue of topIssues) {
        // Skip if a very similar issue already exists
        const alreadyExists = existingIssues.some(e =>
          e.title.toLowerCase().includes(
            issue.title.toLowerCase().replace(/`/g, "").slice(0, 30)
          )
        );
        if (alreadyExists) continue;

        const created = await createGitHubIssue(
          owner, repo, token,
          `[DevFlow] ${issue.title}`,
          formatIssueBody(issue),
          ["devflow-agent", issue.type.replace(/_/g, "-"), issue.severity]
        );

        if (created) {
          createdIssues.push(created);
        } else {
          canCreateIssues = false; // no write access
        }
      }

      await send({
        type: "step", id: "create", status: "done",
        detail: canCreateIssues
          ? `${createdIssues.length} issue(s) created on GitHub`
          : "Read-only token — issues detected but not created (add 'repo' write scope to create them)",
      });

      // ── Step 7: Save to MongoDB ───────────────────────────────
      await send({ type: "step", id: "save", status: "running" });
      // MongoDB persistence — works when MONGODB_URI is set
      let saved = false;
      try {
        const { getMongoDatabase } = await import("@/lib/mongodb");
        const { validateEnv } = await import("@/lib/env");
        const env = validateEnv();
        if (env.MONGODB_URI) {
          const db = await getMongoDatabase({ uri: env.MONGODB_URI, dbName: env.MONGODB_DB_NAME });
          await db.collection("analysis_snapshots").insertOne({
            owner, repo, projectUrl,
            filesAnalyzed: codeFiles.length,
            linesOfCode,
            testCoverage,
            issueCount: detectedIssues.length,
            createdIssues: createdIssues.length,
            timestamp: new Date().toISOString(),
          });
          saved = true;
        }
      } catch { /* MongoDB not configured — silently skip */ }
      await send({
        type: "step", id: "save", status: "done",
        detail: saved ? "Snapshot saved to MongoDB" : "MongoDB not configured — skipped",
      });

      // ── Final result ──────────────────────────────────────────
      const result: AnalysisResult = {
        owner,
        repo,
        projectUrl,
        projectSummary,
        filesAnalyzed: codeFiles.length,
        linesOfCode,
        testCoverage,
        detectedIssues,
        issuesCreated: createdIssues.length,
        issueLinks: createdIssues.map(i => i.url),
        canCreateIssues,
        timestamp: new Date().toISOString(),
      };

      await send({ type: "result", data: result });
    } catch (err) {
      await send({
        type: "error",
        message: err instanceof Error ? err.message : "Analysis failed",
      });
    } finally {
      await writer.close();
    }
  })();

  return new Response(stream.readable.pipeThrough(new TextEncoderStream()), {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
