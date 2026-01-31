import { generateStructured } from './gemini.js';

const PLANNER_PROMPT = `You are an AI project manager. Break the goal into a timeline with milestones and tasks.

Input:
- Goal: {goal}
- Team size: {teamSize}
- Tech stack: {techStack}
- Skill level: {skillLevel}
- Total days: {totalDays}

Return a JSON object with this exact structure:
{
  "milestones": [
    {
      "dayRange": "Day 1–3",
      "goal": "Short milestone goal",
      "tasks": ["Task 1", "Task 2", "Task 3"]
    }
  ],
  "totalDays": number
}

Rules:
- Spread work evenly across the given days.
- Order milestones by dependency (setup first, then features).
- Each milestone has 3–6 concrete tasks.
- Match complexity to skill level (Beginner = smaller steps).`;

export async function createPlan(input) {
  const totalDays = Number(input.totalDays) || 14;
  const prompt = PLANNER_PROMPT.replace('{goal}', input.goal || '')
    .replace('{teamSize}', String(input.teamSize || 1))
    .replace('{techStack}', input.techStack || '')
    .replace('{skillLevel}', input.skillLevel || 'Beginner')
    .replace(/{totalDays}/g, String(totalDays));

  const plan = await generateStructured(prompt);
  if (!plan.milestones || !Array.isArray(plan.milestones)) {
    throw new Error('Invalid plan: missing milestones array');
  }
  return { ...plan, totalDays };
}
