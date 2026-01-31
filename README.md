# AI Project Manager for Student Teams

Notion + GitHub + Jira + Brain — powered by Gemini. Turns a vague goal into a living project plan, monitors GitHub progress, detects blockers, and replans autonomously.

## Stack

- **Frontend**: React (Vite), dashboard with goal, timeline, status, Gemini advice
- **Backend**: Node.js (Express), Gemini agents (Planner, Analyzer, Replanner), GitHub API (private repos), JSON memory
- **Refresh**: "Check progress" button + cron every N hours (env `REFRESH_CRON_HOURS`)

## Setup

### 1. Backend

```bash
cd ai-project-manager/backend
cp .env.example .env
# Edit .env: set GEMINI_API_KEY and GITHUB_TOKEN (repo scope for private repos)
npm install
npm run dev
```

Runs at `http://localhost:4000`.

### 2. Frontend

```bash
cd ai-project-manager/frontend
npm install
npm run dev
```

Runs at `http://localhost:5173`. API calls are proxied to the backend.

### 3. Env (backend `.env`)

| Variable | Description |
|----------|-------------|
| `GEMINI_API_KEY` | Required. From [Google AI Studio](https://aistudio.google.com/apikey). |
| `GITHUB_TOKEN` | Required for private repos. Personal Access Token with `repo` scope. |
| `PORT` | Server port (default 4000). |
| `REFRESH_CRON_HOURS` | Run monitor every N hours (default 4). |

## Usage

1. **Create project**: Goal, team size, tech stack, skill level, GitHub repo URL (optional), total days. Submit → Gemini generates milestones and tasks; plan is saved.
2. **Dashboard**: View goal, timeline, current milestone, status (On track / Behind / Blocked), Gemini summary and recommendations.
3. **Check progress**: Click "Check progress" to fetch GitHub activity, run the analyzer, and optionally auto-replan if behind.
4. Cron (if enabled) runs the same refresh for all projects with a GitHub repo every N hours.

## Project layout

```
ai-project-manager/
├── backend/
│   ├── src/
│   │   ├── agents/     # Gemini: planner, analyzer, replanner
│   │   ├── github/     # Octokit client for private repos
│   │   ├── memory/     # JSON store (data/projects.json)
│   │   ├── cron/       # Scheduled refresh
│   │   ├── routes/     # /api/projects
│   │   └── index.js
│   ├── data/           # Created at runtime
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── pages/      # Home, ProjectDashboard
│   │   ├── App.jsx
│   │   └── main.jsx
│   └── package.json
└── README.md
```

## License

MIT.
