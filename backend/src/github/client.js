import { Octokit } from 'octokit';

const token = process.env.GITHUB_TOKEN;

function getOctokit() {
  if (!token) return null;
  return new Octokit({ auth: token });
}

/**
 * Parse repo URL or "owner/repo" into { owner, repo }.
 * Supports: https://github.com/owner/repo, git@github.com:owner/repo.git, owner/repo
 */
export function parseRepoUrl(url) {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  const githubMatch = trimmed.match(/github\.com[/:]([^/]+)\/([^/]+?)(?:\.git)?\/?$/i);
  if (githubMatch) return { owner: githubMatch[1], repo: githubMatch[2].replace(/\.git$/, '') };
  const slashMatch = trimmed.match(/^([^/]+)\/([^/]+)$/);
  if (slashMatch) return { owner: slashMatch[1], repo: slashMatch[2] };
  return null;
}

/**
 * Fetch summary of GitHub activity for the repo (private repos need GITHUB_TOKEN).
 */
export async function getRepoActivity(repoUrl, sinceDays = 7) {
  const octokit = getOctokit();
  if (!octokit) {
    return { error: 'GITHUB_TOKEN not set', commitsToday: 0, filesTouched: [], lastCommitTime: null, prsOpen: 0, issuesOpen: 0 };
  }

  const parsed = parseRepoUrl(repoUrl);
  if (!parsed) {
    return { error: 'Invalid repo URL', commitsToday: 0, filesTouched: [], lastCommitTime: null, prsOpen: 0, issuesOpen: 0 };
  }

  const { owner, repo } = parsed;
  const since = new Date();
  since.setDate(since.getDate() - sinceDays);
  const sinceISO = since.toISOString();

  try {
    const [commitsRes, prsRes, issuesRes] = await Promise.all([
      octokit.rest.repos.listCommits({ owner, repo, since: sinceISO, per_page: 30 }),
      octokit.rest.pulls.list({ owner, repo, state: 'open', per_page: 10 }),
      octokit.rest.issues.listForRepo({ owner, repo, state: 'open', per_page: 10 }),
    ]);

    const commits = commitsRes.data || [];
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const commitsToday = commits.filter((c) => new Date(c.commit.author?.date || 0) >= todayStart).length;

    let filesTouched = [];
    if (commits[0]?.sha) {
      try {
        const { data } = await octokit.rest.repos.getCommit({ owner, repo, ref: commits[0].sha });
        filesTouched = (data.files || []).map((f) => f.filename).filter(Boolean).slice(0, 20);
      } catch (_) {}
    }
    const lastCommit = commits[0];
    const lastCommitTime = lastCommit?.commit?.author?.date ? `${lastCommit.commit.author.date} (${relativeTime(lastCommit.commit.author.date)})` : null;

    return {
      commitsToday,
      commitsLast7Days: commits.length,
      filesTouched,
      lastCommitTime,
      prsOpen: (prsRes.data || []).length,
      issuesOpen: (issuesRes.data || []).length,
      recentCommitMessages: commits.slice(0, 5).map((c) => c.commit?.message?.split('\n')[0] || '').filter(Boolean),
    };
  } catch (err) {
    return {
      error: err.message || 'GitHub API error',
      commitsToday: 0,
      filesTouched: [],
      lastCommitTime: null,
      prsOpen: 0,
      issuesOpen: 0,
    };
  }
}

function relativeTime(iso) {
  const d = new Date(iso);
  const now = new Date();
  const diffMs = now - d;
  const hours = Math.floor(diffMs / 3600000);
  const days = Math.floor(hours / 24);
  if (days > 0) return `${days} day(s) ago`;
  if (hours > 0) return `${hours} hour(s) ago`;
  return 'recently';
}
