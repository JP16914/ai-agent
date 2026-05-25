# Phase 1 Quick Start Guide

Welcome to DevFlow Agent Phase 1! This guide will help you get the autonomous analyzer running locally.

---

## Prerequisites

- **Node.js**: ≥ 24.0.0
- **MongoDB**: Local or Atlas
- **GitHub/GitLab token**: For analyzing projects
- **Git**: For cloning the repo

---

## 1. Clone and Install

```powershell
# Clone the project
git clone <repo-url>
cd ai-agent

# Install dependencies
npm.cmd install

# Copy environment template
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

---

## 2. Configure Environment

Edit `.env` with your settings:

```env
# Required: Pick one
GITHUB_TOKEN=ghp_xxxxxxxxxxxxx
# OR
GITLAB_READ_TOKEN=glpat_xxxxxxxxxxxxx
GITLAB_BASE_URL=https://gitlab.com

# Optional: MongoDB (for storing analysis history)
MONGODB_URI=mongodb://localhost:27017/devflow_agent
MONGODB_DB_NAME=devflow_agent

# Optional: Project settings
PROJECT_ID=local-devflow-agent
```

### Get GitHub Token

1. Go to https://github.com/settings/tokens
2. Click "Generate new token (classic)"
3. Select scopes: `repo`, `read:user`, `read:project`
4. Copy token and paste into `.env`

### Get GitLab Token

1. Go to https://gitlab.com/-/user_settings/personal_access_tokens
2. Create token with scopes: `api`, `read_repository`, `read_api`
3. Copy token and paste into `.env`

### Set Up MongoDB

**Option A: MongoDB Atlas (Cloud)**
```
1. Go to https://www.mongodb.com/cloud/atlas
2. Create free account and cluster
3. Get connection string: mongodb+srv://user:pass@cluster.mongodb.net/devflow_agent
4. Paste into MONGODB_URI in .env
```

**Option B: Local MongoDB with Docker**
```powershell
docker compose up -d mongodb
# Set MONGODB_URI=mongodb://localhost:27017/devflow_agent
```

**Option C: Local MongoDB (Manual Install)**
```powershell
# Install MongoDB locally, then set:
# MONGODB_URI=mongodb://localhost:27017/devflow_agent
```

---

## 3. Run the App

```powershell
# Verify everything is set up correctly
npm.cmd run verify

# Start development server
npm.cmd run dev
```

Then open: **http://localhost:3000**

---

## 4. Using the Analyzer

### First Analysis

1. **Go to http://localhost:3000**
2. **Paste a project URL**:
   ```
   https://github.com/some-user/some-project
   ```
3. **Paste your token** (GitHub or GitLab)
4. **Click "Analyze Project"**
5. Watch the analysis progress
6. See created issues at the bottom

### Analysis Progress

You'll see 7 steps:
1. 📖 Reading project documentation
2. 📂 Crawling entire codebase
3. 🔍 Analyzing code for issues
4. 📋 Reading sprint board
5. ✅ Verifying codebase alignment
6. 🚀 Creating GitHub/GitLab issues
7. 💾 Saving analysis to MongoDB

### View History

- Click the **"History"** tab to see past analyses
- Helpful for tracking improvements over time

---

## 5. Development Commands

```powershell
# Start dev server (hot reload)
npm run dev

# Run tests
npm test

# Watch mode (re-run on file change)
npm run test:watch

# Type check
npm run typecheck

# Lint code
npm run lint

# Verify all checks (typecheck + tests)
npm run verify

# Production build
npm run build

# Start production server
npm start
```

---

## 6. Project Structure

```
ai-agent/
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── analyze/         (⏳ TODO: implement)
│   │   │   ├── analysis/        (⏳ TODO: implement)
│   │   │   └── health/          ✅ Working
│   │   ├── page.tsx             ✅ Main page
│   │   └── layout.tsx           ✅ Root layout
│   ├── components/
│   │   ├── devflow-agent-analyzer.tsx     ✅ Phase 1 UI
│   │   └── devflow-agent-analyzer.test.tsx ✅ Tests
│   └── lib/
│       ├── doc-reader.ts           (⏳ TODO)
│       ├── codebase-crawler.ts     (⏳ TODO)
│       ├── code-analyzer.ts        (⏳ TODO)
│       ├── sprint-reader.ts        (⏳ TODO)
│       ├── alignment-verifier.ts   (⏳ TODO)
│       ├── issue-creator.ts        (⏳ TODO)
│       ├── mongodb.ts              ✅ Connection
│       └── env.ts                  ✅ Validation
├── README.md                    ✅ Project overview
├── planning.md                  ✅ MVP plan
├── design.md                    ✅ Architecture
├── codex.md                     ✅ Execution log
├── PHASE_1_IMPLEMENTATION.md    ✅ Implementation guide
└── PHASE_1_QUICKSTART.md        ✅ This file
```

---

## 7. Current Phase Status

### ✅ Complete (Phase 0)
- Project scaffold
- Development scripts
- Environment setup
- MongoDB connection
- Basic API routes
- Phase 1 UI/UX

### 🚧 In Progress (Phase 1)
- Documentation reader (TBD)
- Codebase crawler (TBD)
- Code analyzer (TBD)
- Sprint board reader (TBD)
- Alignment verifier (TBD)
- Issue auto-creator (TBD)

### 📋 Planned (Phase 2+)
- Continuous monitoring
- Auto issue status updates
- Trend detection
- Frontend dashboard

---

## 8. Testing the UI Locally

The analyzer currently uses **mock data** for demonstration:

```powershell
# Start the app
npm run dev

# Open http://localhost:3000
# Enter any project URL and token
# Click "Analyze Project"
# See the analysis flow and mock results
```

**What's mocked**:
- Analysis steps (show progress)
- Detected issues (5 sample issues)
- Created issues (5 mock GitHub issue links)
- Analysis history (stored in component state)

**What will be real** (when backend is complete):
- Actual GitHub/GitLab API calls
- Real codebase analysis
- Real issue creation
- Real MongoDB persistence

---

## 9. First Backend Task (Phase 1)

Start with the **Documentation Reader**:

**File**: `src/lib/doc-reader.ts`

**What to implement**:
```typescript
export async function readProjectDocumentation(input: {
  projectUrl: string;
  platform: "github" | "gitlab";
  token: string;
}): Promise<{
  projectGoal: string;
  techStack: string[];
  deploymentInfo: string;
  knownIssues: string[];
}> {
  // 1. Fetch README.md from GitHub/GitLab API
  // 2. Parse markdown content
  // 3. Extract goal, tech stack, team info
  // 4. Return structured data
}
```

**See**: `PHASE_1_IMPLEMENTATION.md` for detailed specs

---

## 10. Common Issues

### "Module not found" error
```powershell
# Clear node_modules and reinstall
rm -r node_modules
npm.cmd install
```

### "PORT 3000 already in use"
```powershell
# Kill process on port 3000
lsof -ti:3000 | xargs kill -9
# Or use different port
npm run dev -- -p 3001
```

### MongoDB connection error
```
Make sure MONGODB_URI is set in .env
Test with: mongosh <your-connection-string>
```

### Token authentication error
```
Check that your token is valid and has correct scopes
- GitHub: repo, read:user, read:project
- GitLab: api, read_repository, read_api
```

---

## 11. Next Steps

1. ✅ **Start dev server**: `npm run dev`
2. ✅ **Open http://localhost:3000**
3. ✅ **Test the UI** (uses mock data)
4. 📖 **Read** `PHASE_1_IMPLEMENTATION.md`
5. 🔨 **Implement** documentation reader
6. 🧪 **Write tests** before code
7. 🔗 **Wire to frontend** when complete

---

## 12. Getting Help

Check these resources:
- **README.md** - Project overview
- **planning.md** - MVP criteria
- **design.md** - Architecture and API specs
- **codex.md** - Execution log and daily updates
- **PHASE_1_IMPLEMENTATION.md** - Detailed implementation guide

---

## 13. Team Contacts

- **Thien Nguyen** - Product Lead
- **Phuoc Nguyen** - Full-Stack Engineer

---

**You're all set! Happy building! 🚀**

Next: See `PHASE_1_IMPLEMENTATION.md` for the next coding task.
