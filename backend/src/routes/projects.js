import { Router } from 'express';
import path from 'path';
import fs from 'fs/promises';
import * as store from '../memory/store.js';
import { createPlan } from '../agents/planner.js';
import { analyzeProgress } from '../agents/analyzer.js';
import { replan } from '../agents/replanner.js';
import { getRepoActivity } from '../github/client.js';
import { generateScaffold } from '../agents/codeBuilder.js';
import { writeGeneratedFiles, listGeneratedFiles, getGeneratedDir } from '../codegen/writer.js';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const router = Router();

// List all projects
router.get('/projects', async (req, res) => {
  try {
    const list = await store.listProjects();
    res.json(list);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Create project + run planner
router.post('/projects', async (req, res) => {
  try {
    const input = req.body;
    const totalDays = Number(input.totalDays) || 14;
    const project = await store.createProject({ ...input, totalDays });
    const plan = await createPlan({
      goal: project.goal,
      teamSize: project.teamSize,
      techStack: project.techStack,
      skillLevel: project.skillLevel,
      totalDays,
    });
    await store.updateProject(project.id, { plan });
    const updated = await store.getProject(project.id);
    res.status(201).json(updated);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Get one project
router.get('/projects/:id', async (req, res) => {
  try {
    const project = await store.getProject(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    res.json(project);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Refresh: fetch GitHub data, run analyzer, optionally replan
router.post('/projects/:id/refresh', async (req, res) => {
  try {
    const project = await store.getProject(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    if (!project.plan) return res.status(400).json({ error: 'No plan yet' });

    const totalDays = project.plan.totalDays ?? 14;
    const start = new Date(project.createdAt);
    const currentDay = Math.min(
      Math.max(1, Math.floor((Date.now() - start.getTime()) / 86400000) + 1),
      totalDays
    );

    let githubSummary = { error: 'No repo or token', commitsToday: 0, filesTouched: [], lastCommitTime: null };
    if (project.githubRepoUrl) {
      githubSummary = await getRepoActivity(project.githubRepoUrl, 7);
    }

    const analysis = await analyzeProgress(
      project,
      typeof githubSummary.error === 'string' ? JSON.stringify(githubSummary) : githubSummary,
      currentDay,
      totalDays
    );

    const updates = {
      lastAnalyzedAt: new Date().toISOString(),
      status: analysis.status ?? project.status,
      recommendation: analysis.recommendation ?? project.recommendation,
      blockers: analysis.blocker
        ? [...(project.blockers || []).slice(-4), { at: new Date().toISOString(), text: analysis.blocker }]
        : project.blockers,
      currentMilestoneIndex: typeof analysis.currentMilestoneIndex === 'number' ? analysis.currentMilestoneIndex : project.currentMilestoneIndex,
      summary: analysis.summary ?? project.summary,
      lastGithubSummary: githubSummary,
    };

    // Auto-replan if behind or blocked
    if ((analysis.status === 'behind' || analysis.status === 'blocked') && analysis.blocker) {
      try {
        const newPlan = await replan(project, analysis.blocker, currentDay, totalDays);
        updates.plan = newPlan;
        updates.progressLog = [
          ...(project.progressLog || []),
          { date: new Date().toISOString(), note: `Auto-replanned: ${analysis.blocker}` },
        ].slice(-20);
      } catch (replanErr) {
        updates.summary = (updates.summary || '') + ' (Replan failed: ' + replanErr.message + ')';
      }
    }

    await store.updateProject(project.id, updates);
    const updated = await store.getProject(project.id);
    res.json(updated);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Generate codebase: Gemini → write files to generated/<id>/
router.post('/projects/:id/generate-code', async (req, res) => {
  try {
    const project = await store.getProject(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });

    const scaffold = await generateScaffold(project);
    const { written, errors } = await writeGeneratedFiles(project.id, scaffold.files);

    await store.updateProject(project.id, {
      generatedAt: new Date().toISOString(),
      generatedFiles: written,
    });

    const updated = await store.getProject(project.id);
    res.json({
      project: updated,
      written,
      errors: errors.length ? errors : undefined,
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// List generated files
router.get('/projects/:id/generated-files', async (req, res) => {
  try {
    const project = await store.getProject(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });

    const files = await listGeneratedFiles(project.id);
    res.json({ files, generatedAt: project.generatedAt });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Download generated codebase as ZIP
router.get('/projects/:id/download', async (req, res) => {
  try {
    const project = await store.getProject(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });

    const dir = getGeneratedDir(project.id);
    try {
      await fs.access(dir);
    } catch {
      return res.status(404).json({ error: 'No generated codebase yet. Run Generate codebase first.' });
    }

    const mod = await import('adm-zip');
    const AdmZip = mod.default ?? mod;
    const zip = new AdmZip();
    zip.addLocalFolder(dir, '');
    const buffer = zip.toBuffer();

    const zipName = `codebase-${project.id}.zip`;
    res.attachment(zipName);
    res.setHeader('Content-Type', 'application/zip');
    res.send(buffer);
  } catch (e) {
    if (!res.headersSent) res.status(500).json({ error: e.message });
  }
});

export default router;
