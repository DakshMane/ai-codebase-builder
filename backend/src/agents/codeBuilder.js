import { generateStructured } from './gemini.js';

const SCAFFOLD_PROMPT = `You are an expert developer. Generate the INITIAL CODEBASE for this project.

Project goal: {goal}
Tech stack: {techStack}
Skill level: {skillLevel}

First milestone from the plan (for context):
{milestoneSummary}

Generate a minimal working scaffold only. Return a JSON object with exactly this shape:
{
  "files": [
    { "path": "relative/path/from/project/root", "content": "full file content as string" }
  ]
}

Rules:
- path: use forward slashes, no leading slash, no .. or absolute paths.
- Include only essential files to get the project running (e.g. package.json, main entry, one page/component, README).
- If stack includes "React" or "Vite": create a small React app (package.json, index.html, src/main.jsx, src/App.jsx, vite.config.js).
- If stack includes "Node" or "Express": create a minimal backend (package.json, index.js or src/index.js).
- Prefer a single frontend OR single backend in this scaffold; if both, use "frontend/" and "backend/" subdirs.
- Keep each file under 150 lines; use concise comments.
- content must be valid; escape newlines and quotes in JSON (or use string as-is if your API supports multiline).
- Return ONLY valid JSON, no markdown.`;

/**
 * Build scaffold prompt and get file list from Gemini.
 * @param {{ goal: string, techStack: string, skillLevel: string, plan?: { milestones?: Array<{ dayRange?: string, goal?: string, tasks?: string[] }> } }} project
 * @returns { Promise<{ files: Array<{ path: string, content: string }> }> }
 */
export async function generateScaffold(project) {
  const milestoneSummary = project.plan?.milestones?.[0]
    ? JSON.stringify(project.plan.milestones[0], null, 2)
    : 'No milestone yet';

  const prompt = SCAFFOLD_PROMPT.replace('{goal}', project.goal || 'Web app')
    .replace('{techStack}', project.techStack || 'React, Node')
    .replace('{skillLevel}', project.skillLevel || 'Beginner')
    .replace('{milestoneSummary}', milestoneSummary);

  const out = await generateStructured(prompt);
  if (!out?.files || !Array.isArray(out.files)) {
    throw new Error('Invalid code builder response: missing files array');
  }
  return out;
}
