# Contributing

Welcome! This document is the source of truth for how we work on this project. Read it once before you start, and skim it whenever you're unsure.

## TL;DR — the golden rule

**Nobody pushes to `main` directly.** Every change — frontend, backend, docs, config — lands through a feature branch and a Merge Request (MR).

## Project layout

This is a Next.js (App Router) project. The split between frontend and backend lives inside `src/`:

| Area | Lives in | Owned by |
| --- | --- | --- |
| **Frontend** (pages, UI, components, public assets) | `src/app/(routes)`, `src/components/`, `public/` | Frontend reviewer |
| **Backend** (API routes, server logic) | `src/app/api/`, `src/lib/` (server-side modules) | Backend reviewer |
| **Shared** (types, utilities, configs) | `src/lib/` (pure), root config files | Both |
| **Tests** | `tests/` | Author of the change |

When you start a task, decide upfront whether it's frontend, backend, or both — that determines your branch name and which reviewer to request.

## Branching

We use a lightweight Git Flow. The branch name signals what the change is:

```
feature/<area>-<short-description>     # new functionality
fix/<area>-<short-description>         # bug fixes
chore/<short-description>              # tooling, deps, config
docs/<short-description>               # documentation only
```

`<area>` is one of: `fe` (frontend), `be` (backend), `shared`, `infra`.

Examples:

```
feature/fe-chat-message-list
feature/be-release-readiness-endpoint
fix/fe-button-loading-state
fix/be-chat-stream-timeout
chore/upgrade-next-15
docs/contributing-guide
```

Keep branches **short-lived** — open the MR within a day or two, even as a Draft.

## Commit messages

Use [Conventional Commits](https://www.conventionalcommits.org/) so the history reads cleanly:

```
<type>(<scope>): <subject>

[optional body]
```

`type` is one of: `feat`, `fix`, `refactor`, `chore`, `docs`, `test`, `style`, `perf`.

Examples:

```
feat(fe): add chat message list with virtualization
fix(be): handle empty payload in /api/chat
refactor(shared): extract bug-memory client
chore: bump next to 15.2.1
docs: add CONTRIBUTING guide
```

One logical change per commit. Don't pile fifteen unrelated fixes into one commit.

## Workflow — step by step

1. **Pull latest main**
   ```sh
   git checkout main
   git pull --ff-only
   ```

2. **Create your branch**
   ```sh
   git checkout -b feature/fe-chat-message-list
   ```

3. **Make changes, commit small, push early**
   ```sh
   git add <files>
   git commit -m "feat(fe): scaffold chat message list"
   git push -u origin feature/fe-chat-message-list
   ```

4. **Open a Draft MR on GitLab** as soon as you push. Title it `Draft: <what you're doing>`. This gives your partner visibility and gets CI running on every push.

5. **Iterate**: push more commits, address review comments. The MR description should always reflect the latest state.

6. **Mark Ready for Review** when CI is green and the change is complete. Assign your partner as Reviewer.

7. **Merge** once approved and CI is green. Use **Squash & merge** with a clean Conventional Commit message so `main` history stays tidy.

8. **Delete the branch** (GitLab can do this automatically — turn on "Delete source branch when MR is accepted").

## Merge Request checklist

The MR template fills this in for you. Every MR must have:

- A clear title following Conventional Commit format
- A description of *what* changed and *why* (not just *how*)
- A linked issue (`Closes #123`) when applicable
- Screenshots or short clips for any UI change
- Green CI (lint + typecheck + tests + build)
- At least one approving review

## Reviewing

- Be kind, be specific. Comment on lines, not on people.
- If you're blocked on something, say so explicitly — don't approve a half-broken MR.
- Small MRs deserve fast reviews. Aim to respond within one working day.

## Local checks before pushing

Run these locally to catch issues before CI does:

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

## Secrets

Never commit secrets. `.env` is gitignored — keep API keys, tokens, and credentials there. Share `.env.example` with placeholder keys instead.

## Questions

Open an issue with the `question` label, or ping your partner directly. When in doubt: smaller MRs, smaller branches, clearer commit messages.
