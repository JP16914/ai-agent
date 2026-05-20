@echo off
setlocal EnableDelayedExpansion
REM ---------------------------------------------------------------
REM One-shot setup + push to GitLab.
REM Run this once. After it completes successfully, DELETE this file
REM (it contains your access token) and revoke the token on GitLab.
REM ---------------------------------------------------------------

cd /d "%~dp0"

set "REPO_URL=https://gitlab.com/thiennguyentam56-group/ai-agent.git"
set "PUSH_URL=https://oauth2:glpat-_WksvHhMSeJrVJw850cEo2M6MQpvOjEKdTptdXlzZQ8.01.171yqe9w4@gitlab.com/thiennguyentam56-group/ai-agent.git"

echo.
echo === [1/6] Removing stray nested .git inside src\app ===
if exist "src\app\.git" (
  echo Found src\app\.git — removing so files are tracked normally.
  rmdir /s /q "src\app\.git"
) else (
  echo OK — no nested .git in src\app.
)

echo.
echo === [2/6] Removing stale lock files ===
del /f /q ".git\index.lock" 2>nul
del /f /q ".git\config.lock" 2>nul
del /f /q ".git\HEAD.lock" 2>nul
del /f /q ".git\packed-refs.lock" 2>nul
del /f /q ".git\refs\heads\master.lock" 2>nul
del /f /q ".git\refs\heads\main.lock" 2>nul
echo OK.

echo.
echo === [3/6] Renaming branch master to main ===
for /f "tokens=*" %%b in ('git branch --show-current') do set "CURBRANCH=%%b"
if /i "!CURBRANCH!"=="master" (
  git branch -m master main
  echo Renamed.
) else (
  echo Already on '!CURBRANCH!' — skipping rename.
)

echo.
echo === [4/6] Un-tracking src\app as submodule, then re-adding as files ===
git rm --cached -r --ignore-unmatch src/app
git add -A
echo.
echo Files staged:
git status --short

echo.
echo === [5/6] Committing setup ===
git -c user.name="Thien Tam" -c user.email="thiennguyentam56@gmail.com" commit -m "chore: set up collaborative GitLab workflow" -m "- fix: untrack stray src/app submodule, add files normally" -m "- add CONTRIBUTING.md with branch/commit conventions" -m "- add .gitlab/ MR and issue templates" -m "- add CODEOWNERS for FE/BE review routing" -m "- add .gitlab-ci.yml (lint, typecheck, test, build)" -m "- rename default branch master -> main"
if errorlevel 1 (
  echo.
  echo Commit failed or nothing to commit. Continuing to push anyway.
)

echo.
echo === [6/6] Pushing main to GitLab ===
git push "%PUSH_URL%" main:main
if errorlevel 1 (
  echo.
  echo *** Push failed. Read the error above. ***
  pause
  exit /b 1
)

echo.
echo === Cleanup ===
REM Make 'origin' point at the clean URL (no token) so future pushes use credential helper, not embedded token.
git remote set-url origin "%REPO_URL%" 2>nul
if errorlevel 1 git remote add origin "%REPO_URL%"
git branch --set-upstream-to=origin/main main 2>nul

echo.
echo ========================================================
echo  Push complete.
echo.
echo  NEXT STEPS:
echo   1. Delete this file (push-to-gitlab.bat) so the token
echo      doesn't sit on disk.
echo   2. Revoke that token at
echo      https://gitlab.com/-/user_settings/personal_access_tokens
echo      and create a fresh one for normal use.
echo   3. Open POST_PUSH_GITLAB_SETUP.md and do the steps in
echo      GitLab's web UI (protect main, invite partner, etc.).
echo ========================================================
echo.
pause
endlocal
