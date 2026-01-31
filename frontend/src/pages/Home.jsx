import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { parseJsonResponse } from '../api';
import styles from './Home.module.css';

const API = '/api';

export default function Home() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    goal: '',
    teamSize: 3,
    techStack: 'React, Node, MongoDB',
    skillLevel: 'Beginner',
    githubRepoUrl: '',
    totalDays: 14,
  });

  useEffect(() => {
    fetch(`${API}/projects`)
      .then(parseJsonResponse)
      .then(setProjects)
      .catch(() => setProjects([]))
      .finally(() => setLoading(false));
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.goal.trim()) return;
    setCreating(true);
    try {
      const res = await fetch(`${API}/projects`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await parseJsonResponse(res);
      if (data.id) window.location.href = `/project/${data.id}`;
      else alert(data.error || 'Failed to create');
    } catch (err) {
      alert(err.message || 'Failed to create project');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1>AI Project Manager</h1>
        <p>Notion + GitHub + Jira + Brain — for student teams</p>
      </header>

      <section className={styles.create}>
        <h2>New project</h2>
        <form onSubmit={handleCreate} className={styles.form}>
          <label>
            Goal
            <textarea
              value={form.goal}
              onChange={(e) => setForm((f) => ({ ...f, goal: e.target.value }))}
              placeholder="e.g. Build a food delivery app in 14 days"
              rows={2}
              required
            />
          </label>
          <div className={styles.row}>
            <label>
              Team size
              <input
                type="number"
                min={1}
                max={20}
                value={form.teamSize}
                onChange={(e) => setForm((f) => ({ ...f, teamSize: +e.target.value }))}
              />
            </label>
            <label>
              Days
              <input
                type="number"
                min={1}
                max={365}
                value={form.totalDays}
                onChange={(e) => setForm((f) => ({ ...f, totalDays: +e.target.value }))}
              />
            </label>
            <label>
              Skill level
              <select
                value={form.skillLevel}
                onChange={(e) => setForm((f) => ({ ...f, skillLevel: e.target.value }))}
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </label>
          </div>
          <label>
            Tech stack
            <input
              value={form.techStack}
              onChange={(e) => setForm((f) => ({ ...f, techStack: e.target.value }))}
              placeholder="React, Node, MongoDB"
            />
          </label>
          <label>
            GitHub repo (private OK; use backend <code>GITHUB_TOKEN</code>)
            <input
              value={form.githubRepoUrl}
              onChange={(e) => setForm((f) => ({ ...f, githubRepoUrl: e.target.value }))}
              placeholder="https://github.com/owner/repo or owner/repo"
            />
          </label>
          <button type="submit" disabled={creating} className={styles.primary}>
            {creating ? 'Creating plan…' : 'Create project & generate plan'}
          </button>
        </form>
      </section>

      <section className={styles.list}>
        <h2>Projects</h2>
        {loading ? (
          <p className={styles.muted}>Loading…</p>
        ) : projects.length === 0 ? (
          <p className={styles.muted}>No projects yet. Create one above.</p>
        ) : (
          <ul className={styles.projectList}>
            {projects.map((p) => (
              <li key={p.id}>
                <Link to={`/project/${p.id}`} className={styles.projectCard}>
                  <span className={styles.goal}>{p.goal || 'Untitled'}</span>
                  <span className={styles.meta}>
                    {p.plan?.milestones?.length ?? 0} milestones · {p.status ?? '—'}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
