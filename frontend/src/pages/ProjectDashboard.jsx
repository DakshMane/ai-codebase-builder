import { useState, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { parseJsonResponse } from '../api';
import styles from './ProjectDashboard.module.css';

const API = '/api';

function StatusBadge({ status }) {
  const map = {
    on_track: { label: 'On track', class: styles.onTrack },
    ahead: { label: 'Ahead', class: styles.ahead },
    behind: { label: 'Behind', class: styles.behind },
    blocked: { label: 'Blocked', class: styles.blocked },
  };
  const s = map[status] || { label: status || '—', class: '' };
  return <span className={`${styles.badge} ${s.class}`}>{s.label}</span>;
}

export default function ProjectDashboard() {
  const { id } = useParams();
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState(null);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState(null);

  const load = () => {
    fetch(`${API}/projects/${id}`)
      .then(parseJsonResponse)
      .then(setProject)
      .catch(() => setProject(null))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [id]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const res = await fetch(`${API}/projects/${id}/refresh`, { method: 'POST' });
      const data = await parseJsonResponse(res);
      if (data.id) setProject(data);
      else alert(data.error || 'Refresh failed');
    } catch (err) {
      alert(err.message || 'Refresh failed');
    } finally {
      setRefreshing(false);
    }
  };

  const handleGenerateCode = async () => {
    setGenerating(true);
    setGenerateError(null);
    try {
      const res = await fetch(`${API}/projects/${id}/generate-code`, { method: 'POST' });
      const data = await parseJsonResponse(res);
      if (data.project) {
        setProject(data.project);
        if (data.errors?.length) setGenerateError(`${data.written?.length ?? 0} files written; ${data.errors.length} failed.`);
      } else {
        setGenerateError(data.error || 'Generate failed');
      }
    } catch (err) {
      setGenerateError(err.message || 'Generate failed');
    } finally {
      setGenerating(false);
    }
  };

  const handleDownloadZip = async () => {
    setDownloadError(null);
    setDownloading(true);
    try {
      const res = await fetch(`${API}/projects/${id}/download`);
      if (!res.ok) {
        const text = await res.text();
        let msg = `Download failed (${res.status})`;
        try {
          const data = text ? JSON.parse(text) : {};
          if (data.error) msg = data.error;
        } catch (_) {}
        setDownloadError(msg);
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `codebase-${id}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      setDownloadError(err.message || 'Download failed');
    } finally {
      setDownloading(false);
    }
  };

  if (loading) return <div className={styles.page}><p className={styles.muted}>Loading…</p></div>;
  if (!project) return <div className={styles.page}><p>Project not found.</p> <Link to="/">Back</Link></div>;

  const plan = project.plan || {};
  const milestones = plan.milestones || [];
  const totalDays = plan.totalDays ?? 14;
  const currentIndex = Math.min(project.currentMilestoneIndex ?? 0, Math.max(0, milestones.length - 1));
  const currentMilestone = milestones[currentIndex] || null;

  return (
    <div className={styles.page}>
      <nav className={styles.nav}>
        <Link to="/">← All projects</Link>
      </nav>

      <header className={styles.header}>
        <h1>{project.goal || 'Untitled project'}</h1>
        <p className={styles.meta}>
          {project.techStack} · Team of {project.teamSize} · {totalDays} days · {project.skillLevel}
        </p>
        {project.githubRepoUrl && (
          <p className={styles.repo}>
            Repo: <a href={project.githubRepoUrl} target="_blank" rel="noopener noreferrer">{project.githubRepoUrl}</a>
          </p>
        )}
      </header>

      <section className={styles.statusSection}>
        <div className={styles.statusRow}>
          <span className={styles.statusLabel}>Status</span>
          <StatusBadge status={project.status} />
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className={styles.refreshBtn}
          >
            {refreshing ? 'Checking…' : 'Check progress'}
          </button>
        </div>
        {project.lastAnalyzedAt && (
          <p className={styles.muted}>Last checked: {new Date(project.lastAnalyzedAt).toLocaleString()}</p>
        )}
      </section>

      <section className={styles.codebaseSection}>
        <h2>Build codebase</h2>
        <p className={styles.muted}>Generate an initial scaffold from your goal and tech stack (Gemini writes the files).</p>
        <button
          type="button"
          onClick={handleGenerateCode}
          disabled={generating}
          className={styles.generateBtn}
        >
          {generating ? 'Generating…' : 'Generate codebase'}
        </button>
        {generateError && <p className={styles.error}>{generateError}</p>}
        {project.generatedAt && (
          <div className={styles.generatedInfo}>
            <p>Generated {project.generatedFiles?.length ?? 0} files at {new Date(project.generatedAt).toLocaleString()}.</p>
            <button
              type="button"
              onClick={handleDownloadZip}
              disabled={downloading}
              className={styles.downloadLink}
            >
              {downloading ? 'Preparing…' : 'Download ZIP'}
            </button>
            {downloadError && <p className={styles.error}>{downloadError}</p>}
          </div>
        )}
      </section>

      {currentMilestone && (
        <section className={styles.currentMilestone}>
          <h2>Current milestone</h2>
          <div className={styles.milestoneCard}>
            <span className={styles.dayRange}>{currentMilestone.dayRange}</span>
            <h3>{currentMilestone.goal}</h3>
            <ul>
              {(currentMilestone.tasks || []).map((t, i) => (
                <li key={i}>{t}</li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {(project.summary || (project.recommendation && project.recommendation.length)) && (
        <section className={styles.advice}>
          <h2>Gemini’s advice</h2>
          {project.summary && <p className={styles.summary}>{project.summary}</p>}
          {project.recommendation && project.recommendation.length > 0 && (
            <ul className={styles.recommendations}>
              {project.recommendation.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          )}
        </section>
      )}

      {project.blockers && project.blockers.length > 0 && (
        <section className={styles.blockers}>
          <h2>Blockers</h2>
          <ul>
            {project.blockers.slice(-5).reverse().map((b, i) => (
              <li key={i}>
                <span className={styles.muted}>{new Date(b.at).toLocaleString()}</span> — {b.text}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={styles.timeline}>
        <h2>Timeline</h2>
        <div className={styles.milestoneList}>
          {milestones.map((m, i) => (
            <div
              key={i}
              className={`${styles.timelineMilestone} ${i === currentIndex ? styles.current : ''}`}
            >
              <span className={styles.dayRange}>{m.dayRange}</span>
              <strong>{m.goal}</strong>
              <ul>
                {(m.tasks || []).slice(0, 4).map((t, j) => (
                  <li key={j}>{t}</li>
                ))}
                {(m.tasks || []).length > 4 && <li className={styles.muted}>+{m.tasks.length - 4} more</li>}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {project.lastGithubSummary && !project.lastGithubSummary.error && (
        <section className={styles.github}>
          <h2>GitHub activity</h2>
          <p>
            Commits today: {project.lastGithubSummary.commitsToday ?? 0} ·
            Last 7 days: {project.lastGithubSummary.commitsLast7Days ?? 0} ·
            Open PRs: {project.lastGithubSummary.prsOpen ?? 0} ·
            Open issues: {project.lastGithubSummary.issuesOpen ?? 0}
          </p>
          {project.lastGithubSummary.lastCommitTime && (
            <p className={styles.muted}>Last commit: {project.lastGithubSummary.lastCommitTime}</p>
          )}
        </section>
      )}
    </div>
  );
}
