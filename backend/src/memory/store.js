import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, '../../data');
const PROJECTS_FILE = path.join(DATA_DIR, 'projects.json');

async function ensureDataDir() {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

async function readProjects() {
  try {
    await ensureDataDir();
  } catch (e) {
    console.error('[store] ensureDataDir failed', e.message);
    return {};
  }
  try {
    const raw = await fs.readFile(PROJECTS_FILE, 'utf-8');
    const data = JSON.parse(raw || '{}');
    return typeof data === 'object' && data !== null ? data : {};
  } catch (e) {
    if (e.code === 'ENOENT') return {};
    console.error('[store] readProjects failed', e.message);
    return {};
  }
}

async function writeProjects(data) {
  await ensureDataDir();
  await fs.writeFile(PROJECTS_FILE, JSON.stringify(data, null, 2), 'utf-8');
}

export async function createProject(input) {
  const projects = await readProjects();
  const id = `proj_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  const project = {
    id,
    createdAt: new Date().toISOString(),
    goal: input.goal || '',
    teamSize: input.teamSize || 1,
    techStack: input.techStack || '',
    skillLevel: input.skillLevel || 'Beginner',
    githubRepoUrl: input.githubRepoUrl || '',
    plan: null,
    progressLog: [],
    blockers: [],
    lastAnalyzedAt: null,
    status: null,
    recommendation: null,
    currentMilestoneIndex: 0,
    generatedAt: null,
    generatedFiles: [],
  };
  projects[id] = project;
  await writeProjects(projects);
  return project;
}

export async function getProject(id) {
  const projects = await readProjects();
  return projects[id] ?? null;
}

export async function updateProject(id, updates) {
  const projects = await readProjects();
  if (!projects[id]) return null;
  projects[id] = { ...projects[id], ...updates };
  await writeProjects(projects);
  return projects[id];
}

export async function listProjects() {
  const projects = await readProjects();
  const list = Object.values(projects || {});
  return list.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
}
