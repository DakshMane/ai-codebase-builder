import cron from 'node-cron';
import * as store from '../memory/store.js';
import { getRepoActivity } from '../github/client.js';
import { analyzeProgress } from '../agents/analyzer.js';
import { replan } from '../agents/replanner.js';

const CRON_HOURS = Math.max(1, parseInt(process.env.REFRESH_CRON_HOURS, 10) || 4);
const CRON_EXPR = `0 */${CRON_HOURS} * * *`; // every N hours

export function startRefreshCron() {
  cron.schedule(CRON_EXPR, async () => {
    console.log('[cron] Running scheduled refresh');
    try {
      const projects = await store.listProjects();
      for (const project of projects) {
        if (!project.plan || !project.githubRepoUrl) continue;
        try {
          const totalDays = project.plan.totalDays ?? 14;
          const start = new Date(project.createdAt);
          const currentDay = Math.min(
            Math.max(1, Math.floor((Date.now() - start.getTime()) / 86400000) + 1),
            totalDays
          );
          const githubSummary = await getRepoActivity(project.githubRepoUrl, 7);
          const analysis = await analyzeProgress(
            project,
            typeof githubSummary.error === 'string' ? JSON.stringify(githubSummary) : githubSummary,
            currentDay,
            totalDays
          );
          const updates = {
            lastAnalyzedAt: new Date().toISOString(),
            status: analysis.status,
            recommendation: analysis.recommendation,
            summary: analysis.summary,
            currentMilestoneIndex: analysis.currentMilestoneIndex ?? project.currentMilestoneIndex,
            lastGithubSummary: githubSummary,
          };
          if (analysis.blocker) {
            updates.blockers = [...(project.blockers || []).slice(-4), { at: new Date().toISOString(), text: analysis.blocker }];
          }
          if ((analysis.status === 'behind' || analysis.status === 'blocked') && analysis.blocker) {
            try {
              const newPlan = await replan(project, analysis.blocker, currentDay, totalDays);
              updates.plan = newPlan;
              updates.progressLog = [
                ...(project.progressLog || []),
                { date: new Date().toISOString(), note: `Auto-replanned: ${analysis.blocker}` },
              ].slice(-20);
            } catch (_) {}
          }
          await store.updateProject(project.id, updates);
        } catch (e) {
          console.error('[cron] Project', project.id, e.message);
        }
      }
    } catch (e) {
      console.error('[cron] Refresh failed', e);
    }
  });
  console.log(`[cron] Refresh scheduled every ${CRON_HOURS} hour(s)`);
}
