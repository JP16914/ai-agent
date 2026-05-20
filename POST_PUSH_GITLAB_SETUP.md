# Post-push setup on GitLab (web UI)

After `push-to-gitlab.bat` succeeds, do these one-time steps in the GitLab web UI so the repo enforces the workflow described in `CONTRIBUTING.md`. None of this can be done from a script — GitLab requires the project owner to click through.

Project URL: <https://gitlab.com/thiennguyentam56-group/ai-agent>

---

## 1. Set the default branch to `main`

**Settings → Repository → Branch defaults**

- Default branch: **`main`**
- Save changes.

Then under **Branches** in the side nav, delete the old `master` branch if it's still listed.

---

## 2. Protect `main`

**Settings → Repository → Protected branches**

Add a protection rule for `main`:

| Setting | Value |
| --- | --- |
| Branch | `main` |
| Allowed to merge | **Maintainers** |
| Allowed to push and merge | **No one** (force everyone through MRs) |
| Allowed to force push | Off |
| Code owner approval required | **On** |

This makes it impossible to push directly to `main` — every change must come through an approved MR.

---

## 3. Configure Merge Request settings

**Settings → Merge requests**

- Merge method: **Fast-forward merge** (clean linear history) — or **Merge commit with semi-linear history** if you prefer to keep the merge bubble.
- Squash commits when merging: **Encourage** (default on, author can toggle off).
- Merge checks:
  - ✅ Pipelines must succeed
  - ✅ All threads must be resolved
  - ✅ Prevent merge if pipeline is skipped
- Merge suggestions: leave defaults.
- Default description template: pick **`Default`** (this is the one in `.gitlab/merge_request_templates/Default.md`).
- ✅ Enable "Delete source branch when merge request is accepted" by default.

---

## 4. Require approvals

**Settings → Merge requests → Merge request approvals**

Add an approval rule:

- Name: `Default`
- Approvals required: **1**
- Eligible approvers: **All members with developer or maintainer role** (or pick specific people)
- ✅ "Code Owner approval" rule — auto-created when `CODEOWNERS` exists. Set approvals required to **1**.
- ✅ Prevent approval by author
- ✅ Prevent approvals by users who add commits

---

## 5. Invite your partner

**Manage → Members → Invite members**

- Username/email: your partner's GitLab handle or email
- Role: **Maintainer** (full collaborator) or **Developer** (can push branches, can't change settings)
- Send invite.

Once they accept, update `CODEOWNERS` to add their handle next to the paths they own (e.g. `/src/app/api/  @partner-username` for backend).

---

## 6. Verify CI is running

**Build → Pipelines**

After your first push you should see a pipeline running for `main`. It runs the four jobs defined in `.gitlab-ci.yml`:

```
install → lint, typecheck, test → build
```

Open the pipeline, watch the jobs go green. If anything fails, click the job to see logs and fix locally before pushing again.

---

## 7. Daily workflow (you and your partner)

From this point on:

```sh
# Start any task
git checkout main
git pull --ff-only
git checkout -b feature/fe-something    # or feature/be-...

# Work, commit small
git add <files>
git commit -m "feat(fe): describe the change"
git push -u origin feature/fe-something

# On GitLab: open a Merge Request, fill the template,
# get CI green, get review, merge. main stays protected and clean.
```

No one pushes to `main` directly — ever. That's the whole point of the setup.
