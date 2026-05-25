/**
 * GitHub REST API client for DevFlow Agent.
 * Handles: repo metadata, file tree, file content,
 * existing issues (dedup), and issue creation.
 */

// ─── Types ────────────────────────────────────────────────────────

export type GitHubTreeItem = {
  path: string;
  type: "blob" | "tree";
  sha: string;
  size?: number;
};

export type RepoFile = {
  path: string;
  content: string;
  lines: number;
  language: string;
};

export type GitHubIssueRef = {
  number: number;
  title: string;
  url: string;
};

// ─── Constants ───────────────────────────────────────────────────

const CODE_EXTS = new Set([
  ".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs",
  ".py", ".go", ".java", ".rb", ".php",
  ".cs", ".cpp", ".c", ".h", ".rs",
  ".swift", ".kt", ".vue", ".svelte"
]);

const SKIP_DIRS = new Set([
  "node_modules", ".git", "dist", "build", ".next", ".nuxt",
  "coverage", ".cache", "vendor", "__pycache__", ".venv", "venv",
  "target", "out", ".output", ".turbo", "storybook-static",
]);

const EXT_TO_LANG: Record<string, string> = {
  ".ts": "typescript",  ".tsx": "typescript",
  ".js": "javascript",  ".jsx": "javascript",
  ".mjs": "javascript", ".cjs": "javascript",
  ".py": "python",      ".go": "go",
  ".java": "java",      ".rb": "ruby",
  ".php": "php",        ".cs": "csharp",
  ".rs": "rust",        ".vue": "vue",
  ".svelte": "svelte",  ".kt": "kotlin",
  ".swift": "swift",
};

// ─── Helpers ─────────────────────────────────────────────────────

function ext(path: string) {
  const i = path.lastIndexOf(".");
  return i === -1 ? "" : path.slice(i).toLowerCase();
}

function shouldSkip(path: string) {
  return path.split("/").some(part => SKIP_DIRS.has(part));
}

export function isCodeFile(path: string) {
  return CODE_EXTS.has(ext(path)) && !shouldSkip(path);
}

export function isTestFile(path: string) {
  return (
    /\.(test|spec)\.[jt]sx?$/.test(path) ||
    /\/__tests__\//.test(path) ||
    /\/tests?\//.test(path)
  );
}

export function parseGitHubUrl(url: string): { owner: string; repo: string } | null {
  try {
    const u = new URL(url.trim());
    if (!u.hostname.includes("github.com")) return null;
    const [, owner, repoRaw] = u.pathname.split("/");
    if (!owner || !repoRaw) return null;
    return { owner, repo: repoRaw.replace(/\.git$/, "") };
  } catch {
    return null;
  }
}

// ─── Core fetch wrapper ──────────────────────────────────────────

async function ghFetch(path: string, token: string, options?: RequestInit) {
  const res = await fetch(`https://api.github.com${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json",
      ...((options?.headers as Record<string, string>) ?? {}),
    },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`GitHub ${res.status} on ${path}: ${text.slice(0, 300)}`);
  }
  return res.json() as Promise<unknown>;
}

// ─── API wrappers ────────────────────────────────────────────────

export async function fetchRepoMeta(owner: string, repo: string, token: string) {
  return ghFetch(`/repos/${owner}/${repo}`, token) as Promise<{
    default_branch: string;
    description: string | null;
    language: string | null;
    stargazers_count: number;
    open_issues_count: number;
  }>;
}

export async function fetchFullTree(
  owner: string, repo: string, token: string
): Promise<GitHubTreeItem[]> {
  const meta = await fetchRepoMeta(owner, repo, token);
  const branch = meta.default_branch || "main";
  const data = await ghFetch(
    `/repos/${owner}/${repo}/git/trees/${branch}?recursive=1`,
    token
  ) as { tree: GitHubTreeItem[]; truncated: boolean };
  return data.tree ?? [];
}

export async function fetchFileContent(
  owner: string, repo: string, path: string, token: string
): Promise<string> {
  const data = await ghFetch(
    `/repos/${owner}/${repo}/contents/${encodeURIComponent(path)}`,
    token
  ) as { encoding?: string; content?: string };
  if (data.encoding === "base64" && data.content) {
    return Buffer.from(data.content.replace(/\n/g, ""), "base64").toString("utf-8");
  }
  return "";
}

/** Read up to `max` code files. Skips files > 200 KB. */
export async function readCodeFiles(
  owner: string, repo: string, token: string,
  tree: GitHubTreeItem[],
  max = 80
): Promise<RepoFile[]> {
  const blobs = tree
    .filter(
      f => f.type === "blob" &&
        isCodeFile(f.path) &&
        (f.size ?? 0) < 200_000   // skip huge files
    )
    .slice(0, max);

  const results: RepoFile[] = [];

  // Batch 6 at a time to respect secondary rate limits
  for (let i = 0; i < blobs.length; i += 6) {
    const batch = blobs.slice(i, i + 6);
    const settled = await Promise.allSettled(
      batch.map(f => fetchFileContent(owner, repo, f.path, token))
    );
    for (let j = 0; j < batch.length; j++) {
      const s = settled[j];
      if (s.status === "fulfilled" && s.value) {
        const content = s.value;
        results.push({
          path: batch[j].path,
          content,
          lines: content.split("\n").length,
          language: EXT_TO_LANG[ext(batch[j].path)] ?? "unknown",
        });
      }
    }
  }
  return results;
}

/** Read README and any top-level markdown docs */
export async function readDocFiles(
  owner: string, repo: string, token: string,
  tree: GitHubTreeItem[]
): Promise<{ path: string; content: string }[]> {
  const docs = tree
    .filter(f =>
      f.type === "blob" &&
      !shouldSkip(f.path) &&
      /\.(md|txt|rst)$/i.test(f.path) &&
      (f.size ?? 0) < 100_000
    )
    .slice(0, 6);

  const results: { path: string; content: string }[] = [];
  for (const d of docs) {
    try {
      const content = await fetchFileContent(owner, repo, d.path, token);
      if (content) results.push({ path: d.path, content });
    } catch { /* skip */ }
  }
  return results;
}

/** Fetch existing open issues for deduplication */
export async function fetchExistingIssues(
  owner: string, repo: string, token: string
): Promise<GitHubIssueRef[]> {
  try {
    const data = await ghFetch(
      `/repos/${owner}/${repo}/issues?state=open&per_page=100`,
      token
    ) as Array<{ number: number; title: string; html_url: string }>;
    return data.map(i => ({ number: i.number, title: i.title, url: i.html_url }));
  } catch {
    return [];
  }
}

/** Create a single GitHub issue. Returns null on permission failure. */
export async function createGitHubIssue(
  owner: string, repo: string, token: string,
  title: string, body: string, labels: string[]
): Promise<GitHubIssueRef | null> {
  try {
    const data = await ghFetch(
      `/repos/${owner}/${repo}/issues`,
      token,
      {
        method: "POST",
        body: JSON.stringify({ title, body, labels }),
      }
    ) as { number: number; title: string; html_url: string };
    return { number: data.number, title: data.title, url: data.html_url };
  } catch (e) {
    // 403 = no write access; 404 = issues disabled; just skip
    const msg = (e as Error).message ?? "";
    if (msg.includes("403") || msg.includes("404") || msg.includes("410")) {
      return null;
    }
    throw e;
  }
}

/** Format a devflow issue body */
export function formatIssueBody(issue: {
  type: string;
  severity: string;
  file: string;
  line?: number;
  description: string;
  suggestion: string;
}): string {
  return `## 🤖 DevFlow Agent — ${issue.severity.toUpperCase()} severity

### Problem
${issue.description}

### Location
- **File**: \`${issue.file}\`${issue.line ? `\n- **Line**: ${issue.line}` : ""}
- **Type**: ${issue.type.replace(/_/g, " ")}

### Suggested fix
${issue.suggestion}

---
*Auto-created by [DevFlow Agent](http://localhost:3000) — re-run analysis to auto-close this issue when fixed.*`;
}
