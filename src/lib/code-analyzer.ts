/**
 * Rule-based code analysis engine for DevFlow Agent.
 * All detection is deterministic — no LLM required for scoring.
 */

import { isTestFile } from "@/lib/github-client";

// ─── Types ────────────────────────────────────────────────────────

export type IssueType =
  | "test_gap"
  | "security"
  | "complexity"
  | "code_smell"
  | "performance"
  | "dead_code";

export type Severity = "high" | "medium" | "low";

export type DetectedIssue = {
  id: string;
  type: IssueType;
  severity: Severity;
  title: string;
  description: string;
  file: string;
  line?: number;
  suggestion: string;
};

export type CodeFile = {
  path: string;
  content: string;
  lines: number;
  language: string;
};

// ─── Security patterns ────────────────────────────────────────────

const SECRET_RULES: Array<{ regex: RegExp; label: string }> = [
  { regex: /(['"`])(sk-[a-zA-Z0-9]{20,})\1/g,           label: "OpenAI API key" },
  { regex: /(['"`])(ghp_[a-zA-Z0-9]{36})\1/g,           label: "GitHub token" },
  { regex: /(['"`])(AIza[0-9A-Za-z\-_]{35})\1/g,        label: "Google API key" },
  { regex: /(['"`])(AKIA[0-9A-Z]{16})\1/g,              label: "AWS access key" },
  { regex: /password\s*[:=]\s*(['"`])[^'"` \t\n${}]{6,}\1/gi, label: "Hardcoded password" },
  { regex: /api[_-]?key\s*[:=]\s*(['"`])[^'"` \t\n${}]{8,}\1/gi, label: "Hardcoded API key" },
  { regex: /secret\s*[:=]\s*(['"`])[^'"` \t\n${}]{8,}\1/gi,     label: "Hardcoded secret" },
];

// ─── Quality patterns ─────────────────────────────────────────────

const QUALITY_RULES: Array<{
  regex: RegExp;
  type: IssueType;
  severity: Severity;
  title: string;
  description: string;
  suggestion: string;
  minMatches: number;
}> = [
  {
    regex: /console\.(log|warn|error|debug|info)\(/g,
    type: "code_smell",
    severity: "low",
    title: "Console logs left in production code",
    description: "Production code should not contain console statements.",
    suggestion: "Remove console.log calls or replace with a structured logger (e.g. pino, winston).",
    minMatches: 3,
  },
  {
    regex: /catch\s*\([^)]*\)\s*\{\s*(\/\/[^\n]*)?\s*\}/g,
    type: "code_smell",
    severity: "medium",
    title: "Empty catch block — errors silently swallowed",
    description: "Errors are caught and discarded, making bugs invisible in production.",
    suggestion: "Log the error or re-throw it. Never silently discard exceptions.",
    minMatches: 1,
  },
  {
    regex: /\beval\s*\(/g,
    type: "security",
    severity: "high",
    title: "Dangerous eval() usage detected",
    description: "eval() executes arbitrary strings as code — a critical injection risk.",
    suggestion: "Replace eval() with JSON.parse(), a proper parser, or sandboxed execution.",
    minMatches: 1,
  },
  {
    regex: /\.innerHTML\s*=/g,
    type: "security",
    severity: "medium",
    title: "innerHTML assignment — potential XSS vector",
    description: "Direct innerHTML writes can execute attacker-injected HTML/JS.",
    suggestion: "Use textContent, createElement, or DOMPurify before assigning to innerHTML.",
    minMatches: 1,
  },
  {
    regex: /TODO|FIXME|HACK/g,
    type: "dead_code",
    severity: "low",
    title: "Unresolved TODO / FIXME comments",
    description: "Untracked TODOs accumulate technical debt over time.",
    suggestion: "Convert each TODO into a GitHub issue so it gets scheduled and tracked.",
    minMatches: 5,
  },
  {
    regex: /setTimeout\s*\(\s*[^,]+,\s*0\s*\)/g,
    type: "performance",
    severity: "low",
    title: "setTimeout(fn, 0) — deferred execution anti-pattern",
    description: "Using setTimeout(fn, 0) to defer work is fragile and hard to trace.",
    suggestion: "Use queueMicrotask(), Promise.resolve().then(), or requestAnimationFrame() instead.",
    minMatches: 1,
  },
  {
    regex: /new\s+Array\s*\(\s*\d+\s*\)\.fill/g,
    type: "performance",
    severity: "low",
    title: "Array.fill() pattern can be simplified",
    description: "new Array(n).fill() is verbose. Array.from() or spread is cleaner.",
    suggestion: "Use Array.from({ length: n }, ...) for clarity.",
    minMatches: 1,
  },
];

// ─── Helpers ──────────────────────────────────────────────────────

let _idSeed = 0;
function nextId() { return String(++_idSeed); }

function lineOf(content: string, regex: RegExp): number | undefined {
  const lines = content.split("\n");
  const r = new RegExp(regex.source, "i");
  for (let i = 0; i < lines.length; i++) {
    if (r.test(lines[i])) return i + 1;
  }
  return undefined;
}

function isCodeFile(path: string) {
  return /\.[jt]sx?$/.test(path) && !isTestFile(path);
}

function testPaths(path: string): string[] {
  const base = path.replace(/\.[jt]sx?$/, "");
  const e = path.match(/\.[jt]sx?$/)?.[0] ?? ".ts";
  return [
    `${base}.test${e}`,
    `${base}.spec${e}`,
    path.replace(/\/src\//, "/src/__tests__/"),
    path.replace(/\/src\//, "/tests/"),
  ];
}

function isHighValuePath(path: string) {
  return /service|handler|controller|api|auth|payment|checkout|database|db|store|model|util|hook/i.test(path);
}

// ─── Main analysis function ───────────────────────────────────────

export function analyzeCodebase(files: CodeFile[]): DetectedIssue[] {
  _idSeed = 0;
  const issues: DetectedIssue[] = [];
  const allPaths = new Set(files.map(f => f.path));

  for (const file of files) {
    const isTest = isTestFile(file.path);
    const isCode = isCodeFile(file.path);

    // ── 1. Test gap ───────────────────────────────────────────────
    if (isCode && file.lines > 15) {
      const hasTest = testPaths(file.path).some(p => allPaths.has(p));
      if (!hasTest) {
        const hiVal = isHighValuePath(file.path);
        issues.push({
          id: nextId(),
          type: "test_gap",
          severity: hiVal ? "high" : "medium",
          title: `No tests for \`${file.path.split("/").pop()}\``,
          description:
            `\`${file.path}\` has no test file. ` +
            (hiVal
              ? "This is a high-value path — bugs here have wide impact."
              : "Untested code increases risk during refactors and releases."),
          file: file.path,
          suggestion:
            `Create \`${testPaths(file.path)[0]}\` and cover the main exported functions.`,
        });
      }
    }

    // ── 2. Secret / security patterns ────────────────────────────
    if (!isTest) {
      for (const { regex, label } of SECRET_RULES) {
        const r = new RegExp(regex.source, regex.flags);
        if (r.test(file.content)) {
          issues.push({
            id: nextId(),
            type: "security",
            severity: "high",
            title: `Possible ${label} hardcoded in source`,
            description:
              `A pattern matching a ${label} was found in \`${file.path}\`. ` +
              "Committing secrets exposes them to anyone with repo access.",
            file: file.path,
            line: lineOf(file.content, regex),
            suggestion:
              "Move this value to an environment variable and rotate the credential immediately.",
          });
          break; // one security issue per file
        }
      }
    }

    // ── 3. File complexity ────────────────────────────────────────
    if (!isTest && file.lines > 350) {
      issues.push({
        id: nextId(),
        type: "complexity",
        severity: file.lines > 700 ? "high" : "medium",
        title: `Large file: \`${file.path.split("/").pop()}\` (${file.lines} lines)`,
        description:
          `\`${file.path}\` is ${file.lines} lines. Files this size are hard to review, ` +
          "test, and understand at a glance.",
        file: file.path,
        suggestion: "Split into smaller, focused modules. Target ≤ 300 lines per file.",
      });
    }

    // ── 4. Quality / pattern rules ────────────────────────────────
    if (!isTest) {
      for (const rule of QUALITY_RULES) {
        const r = new RegExp(rule.regex.source, rule.regex.flags);
        const matches = file.content.match(r) ?? [];
        if (matches.length >= rule.minMatches) {
          issues.push({
            id: nextId(),
            type: rule.type,
            severity: rule.severity,
            title: rule.title,
            description: `Found ${matches.length} instance(s) in \`${file.path}\`. ${rule.description}`,
            file: file.path,
            line: lineOf(file.content, rule.regex),
            suggestion: rule.suggestion,
          });
        }
      }
    }
  }

  // Deduplicate by title (keep first / highest severity), cap at 20
  const seen = new Set<string>();
  const ORDER: Record<Severity, number> = { high: 0, medium: 1, low: 2 };

  return issues
    .sort((a, b) => ORDER[a.severity] - ORDER[b.severity])
    .filter(i => {
      const key = `${i.type}:${i.file}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 20);
}

// ─── Coverage metric ─────────────────────────────────────────────

export function calculateTestCoverage(files: CodeFile[]): number {
  const codeFiles = files.filter(f => isCodeFile(f.path) && f.lines > 10);
  if (codeFiles.length === 0) return 0;
  const allPaths = new Set(files.map(f => f.path));
  const covered = codeFiles.filter(f =>
    testPaths(f.path).some(p => allPaths.has(p))
  );
  return Math.round((covered.length / codeFiles.length) * 100);
}

// ─── Doc extraction (for README summary) ─────────────────────────

export function extractProjectSummary(
  docs: { path: string; content: string }[]
): string {
  const readme = docs.find(d => /readme/i.test(d.path));
  if (!readme) return "No README found.";
  // Take first non-blank, non-heading paragraph
  const lines = readme.content.split("\n");
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith("#") && !trimmed.startsWith("!") && trimmed.length > 20) {
      return trimmed.slice(0, 300);
    }
  }
  return lines.slice(0, 3).join(" ").trim().slice(0, 300);
}
