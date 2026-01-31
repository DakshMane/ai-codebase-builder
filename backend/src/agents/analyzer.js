import { generateStructured } from './gemini.js';

const ANALYZER_PROMPT = `You are an AI project manager analyzing real progress vs the plan.

Plan (milestones and tasks):
{plan}

GitHub activity (recent):
{githubSummary}

Progress log (what we already know):
{progressLog}

Current day of project (1 to totalDays): {currentDay}
Total project days: {totalDays}

Return a JSON object with this exact structure:
{
  "status": "on_track" | "behind" | "blocked" | "ahead",
  "blocker": "One sentence: what is blocking progress, or null if none",
  "recommendation": ["Recommendation 1", "Recommendation 2"],
  "currentMilestoneIndex": number (0-based index of the milestone the team should be on now),
  "summary": "One short paragraph for the team"
}`;

export async function analyzeProgress(project, githubSummary, currentDay, totalDays) {
  const planStr = JSON.stringify(project.plan, null, 2);
  const progressStr = project.progressLog?.length
    ? project.progressLog.map((e) => `${e.date}: ${e.note}`).join('\n')
    : 'No progress logged yet.';

  const prompt = ANALYZER_PROMPT.replace('{plan}', planStr)
    .replace('{githubSummary}', typeof githubSummary === 'string' ? githubSummary : JSON.stringify(githubSummary, null, 2))
    .replace('{progressLog}', progressStr)
    .replace('{currentDay}', String(currentDay))
    .replace('{totalDays}', String(totalDays));

  return generateStructured(prompt);
}
