import { GoogleGenerativeAI } from '@google/generative-ai';

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) console.warn('GEMINI_API_KEY not set – agents will fail');

const genAI = new GoogleGenerativeAI(apiKey || 'dummy');

export function getModel() {
  return genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
}

export async function generateStructured(prompt, jsonOnly = true) {
  const model = getModel();
  const fullPrompt = jsonOnly
    ? `${prompt}\n\nRespond with ONLY valid JSON, no markdown or explanation.`
    : prompt;
  const result = await model.generateContent(fullPrompt);
  const text = result.response?.text?.()?.trim() || '';
  if (!text) throw new Error('Empty response from Gemini');
  if (jsonOnly) {
    const cleaned = text.replace(/^```json?\s*/i, '').replace(/\s*```\s*$/i, '').trim();
    return JSON.parse(cleaned);
  }
  return text;
}
