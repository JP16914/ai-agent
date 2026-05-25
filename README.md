# DevFlow Agent

DevFlow Agent is an **AI autonomous agent** that continuously monitors your GitHub or GitLab project, understands your codebase and sprint goals, detects problems, automatically creates tracking issues, and closes them as problems are resolved.

## The Workflow

### User Submits Project Link

```
User: "Analyze https://github.com/my-team/my-app"
```

### Agent Executes (Fully Autonomous)

1. **Reads Project Documentation**
   - Fetches and parses README.md and markdown docs
   - Extracts project goal, architecture, tech stack
   - Understands sprint/release plans from documentation

2. **Crawls Entire Codebase**
   - Recursively reads all code files
   - Analyzes file structure and dependencies
   - Identifies risky, complex, and untested code

3. **Reads Sprint Board**
   - Fetches GitHub Projects or GitLab Milestones
   - Extracts open, in-progress, and closed issues
   - Maps issue topics to codebase areas

4. **Analyzes for Problems**
   - Code quality issues (optimization, anti-patterns)
   - Test coverage gaps
   - Performance bottlenecks
   - Security vulnerabilities
   - Dependency issues

5. **Verifies Alignment**
   - Checks if sprint board topics match code changes
   - Identifies orphaned issues (sprint issues with no code)
   - Identifies hidden problems (code issues not in sprint)

6. **Automatically Creates Issues**
   - Creates GitHub/GitLab issues for each detected problem
   - Adds detailed descriptions and recommendations
   - Links related files and commits
   - **No approval needed** (agent decides autonomously)

7. **Saves Analysis to MongoDB**
   - Stores codebase snapshot
   - Records all detected issues and scores
   - Stores sprint board state for comparison

### User Re-Submits Same Project Link (One Week Later)

```
User: "Analyze https://github.com/my-team/my-app"
```

### Agent Re-Checks Everything

1. **Compares Current State vs. Previous Run**
   - Identifies code changes since last analysis
   - Detects which old issues were fixed
   - Finds new issues introduced

2. **Auto-Moves Fixed Issues**
   - When a commit fixes an issue, agent automatically moves it:
     - From "To Do" → "In Progress" → "Resolved"
   - Adds comment explaining the fix

3. **Creates Issues for New Problems**
   - Analyzes new code
   - Creates issues for new problems
   - Links to sprint board

4. **Generates Trend Report**
   - Shows code health trend over time
   - Highlights repeated problems
   - Recommends focus areas

---

## Local Setup

### Prerequisites

- Node.js ≥ 24.0.0
- MongoDB (local or Atlas)
- GitHub or GitLab project with read token

### Installation

```powershell
# Clone and install
npm.cmd install

# Copy environment template
if (-not (Test-Path .env)) { Copy-Item .env.example .env }

# Edit .env with your settings
# - GITHUB_TOKEN or GITLAB_READ_TOKEN
# - MONGODB_URI
# - PROJECT_ID or PROJECT_URL

# Verify setup
npm.cmd run verify

# Start development server
npm.cmd run dev
```

Then open `http://localhost:3000` and submit a project link.

---

## MongoDB Setup

MongoDB stores:
- **Project analysis snapshots** (codebase state at each check)
- **Detected issues** (problems found and their status)
- **Issue history** (when issues were created/resolved/reopened)
- **Sprint board snapshots** (milestone state over time)
- **Trend data** (code health metrics)

### Option 1: MongoDB Atlas (Cloud)

```powershell
# Get your connection string from MongoDB Atlas
# Set in .env:
MONGODB_URI=mongodb+srv://user:password@cluster.mongodb.net/devflow_agent
```

### Option 2: Local MongoDB with Docker

```powershell
# Start MongoDB in Docker
docker compose up -d mongodb

# Set in .env:
MONGODB_URI=mongodb://localhost:27017/devflow_agent
```

### Option 3: Local MongoDB (Manual Install)

```powershell
# Install MongoDB locally, then set:
MONGODB_URI=mongodb://localhost:27017/devflow_agent
```

---

## GitHub Setup

1. Create a personal access token: https://github.com/settings/tokens
2. Select scopes: `repo`, `read:user`, `read:project`
3. Add to `.env`:
   ```env
   GITHUB_TOKEN=ghp_xxxxxxxxxxxxx
   ```

---

## GitLab Setup

1. Create a personal access token: https://gitlab.com/-/user_settings/personal_access_tokens
2. Select scopes: `api`, `read_repository`, `read_api`
3. Add to `.env`:
   ```env
   GITLAB_READ_TOKEN=glpat_xxxxxxxxxxxxx
   GITLAB_BASE_URL=https://gitlab.com
   ```

---

## Docker (Full Stack)

To run the entire app in Docker:

```powershell
# Build and start
docker compose up --build

# View logs
docker compose logs -f app

# Stop
docker compose down
```

Then open `http://localhost:3000`.

The Docker setup includes:
- Next.js app on port 3000
- MongoDB on port 27017
- Environment configuration for container networking

---

## Scripts

| Script | Purpose |
|---|---|
| `npm run dev` | Start development server with hot reload |
| `npm run build` | Build for production |
| `npm start` | Start production server |
| `npm run typecheck` | Check TypeScript types |
| `npm test` | Run unit and integration tests |
| `npm run test:watch` | Run tests in watch mode |
| `npm run lint` | Check code quality and style |
| `npm run verify` | Run typecheck + tests (same as CI) |

---

## Project Structure

```
ai-agent/
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── chat/              # Chat backend (uploads, requests, replies)
│   │   │   ├── bug-memory/        # Bug memory CRUD
│   │   │   └── release-readiness/ # Release readiness analysis
│   │   ├── page.tsx               # Main chat page
│   │   └── layout.tsx             # Root layout
│   ├── components/
│   │   └── devflow-agent-chat.tsx # Chat UI component
│   └── lib/
│       ├── agent-chat.ts          # Chat request handling
│       ├── release-readiness.ts   # Scoring engine
│       ├── project-sources.ts     # GitHub/GitLab/MongoDB readers
│       ├── mongodb.ts             # MongoDB connection
│       └── env.ts                 # Environment validation
├── planning.md                     # Project plan and MVP criteria
├── design.md                       # Architecture and design decisions
├── codex.md                        # Daily execution log
└── README.md                       # This file
```

---

## Features

✅ **Working Now**
- Chat interface with file upload
- Release readiness scoring
- GitHub/GitLab data fetching (when configured)
- MongoDB persistence for chat and analysis
- Bug memory lookup

🚧 **In Development**
- Automatic codebase analysis
- Automatic issue creation (no approval gate)
- Continuous monitoring loop (scheduled re-checks)
- Auto issue status updates (detect fixes, close issues)
- Codebase/sprint alignment verification

---

## Current Phase

**Phase 0: Foundation** ✅ Complete
- TypeScript/Next.js scaffold
- Development, build, typecheck, lint, test scripts
- Environment validation
- File upload flow
- Release readiness scoring

**Phase 1: MVP Backend** 🚧 In Progress
- Automatic codebase analysis for issues
- Automatic GitHub/GitLab issue creation
- MongoDB storage for analysis history

**Phase 2: Autonomous Loop** 📋 Planned
- Continuous monitoring (daily/weekly schedule)
- Automatic issue status updates
- Codebase/sprint alignment checking
- Trend detection and reporting

**Phase 3: Frontend Polish** 📋 Planned
- Dashboard with trend visualization
- Analysis history timeline
- Issue creation and status logs

---

## Documentation

- **[planning.md](planning.md)** - MVP goals, test strategy, cost analysis, and implementation phases
- **[design.md](design.md)** - Architecture, API surface, and security model
- **[codex.md](codex.md)** - Daily execution log and status updates

---

## Cost

Estimated monthly cost (1,000 project checks/month):
- **Model tokens** (analysis): ~$16–$25
- **Cloud Run** (API backend): ~$2–$5
- **MongoDB Atlas** (Flex): ~$8–$30
- **GitHub/GitLab**: Free tier available
- **Total**: ~$30–$60/month

See [planning.md](planning.md) for detailed cost breakdown and budget alerts.

---

## Support & Feedback

For issues or feedback, visit:
- GitHub: [Issues](https://github.com/anthropics/claude-code/issues)
- Documentation: See `planning.md`, `design.md`, `codex.md`
