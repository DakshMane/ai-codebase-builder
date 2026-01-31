import { generateStructured } from './gemini.js';

const REPLANNER_PROMPT = `You are an AI project manager. The team is behind schedule. Replan to still deliver a demo by the end date.

Original goal: {goal}
Original plan:
{plan}

Why we're behind / blocker: {blocker}
Current day: {currentDay}
Total days: {totalDays}
Tech stack: {techStack}

Return a JSON object with the SAME structure as the plan:
{
  "milestones": [
    {
      "dayRange": "Day X–Y",
      "goal": "Short milestone goal",
      "tasks": ["Task 1", "Task 2"]
    }
  ],
  "totalDays": number
}

Rules:
- Keep totalDays the same.
- Cut or merge scope so remaining work fits in remaining days.
- Prioritize demo-critical features; drop or postpone nice-to-haves.
- Respond with ONLY valid JSON.`;

export async function replan(project, blocker, currentDay, totalDays) {
  const prompt = REPLANNER_PROMPT.replace('{goal}', project.goal || '')
    .replace('{plan}', JSON.stringify(project.plan, null, 2))
    .replace('{blocker}', blocker || 'Behind schedule')
    .replace('{currentDay}', String(currentDay))
    .replace('{totalDays}', String(totalDays))
    .replace('{techStack}', project.techStack || '');

  const newPlan = await generateStructured(prompt);
  if (!newPlan.milestones || !Array.isArray(newPlan.milestones)) {
    throw new Error('Invalid replan: missing milestones array');
  }
  return { ...newPlan, totalDays: newPlan.totalDays ?? totalDays };
}
