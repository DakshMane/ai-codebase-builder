import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const GENERATED_ROOT = path.join(__dirname, '../../generated');

/**
 * Sanitize relative path: no .., no absolute, forward slashes normalized.
 * @param {string} raw
 * @returns {string} path relative to project root, or empty if invalid
 */
export function sanitizePath(raw) {
  if (typeof raw !== 'string' || !raw.trim()) return '';
  const normalized = path.normalize(raw.trim().replace(/\\/g, '/'));
  if (normalized.startsWith('..') || path.isAbsolute(normalized)) return '';
  return normalized.replace(/\\/g, '/');
}

/**
 * Write files into generated/<projectId>/.
 * @param {string} projectId
 * @param {Array<{ path: string, content: string }>} files
 * @returns {{ written: string[], errors: Array<{ path: string, error: string }> }}
 */
export async function writeGeneratedFiles(projectId, files) {
  const baseDir = path.join(GENERATED_ROOT, projectId);
  await fs.mkdir(baseDir, { recursive: true });

  const written = [];
  const errors = [];

  for (const file of files) {
    const relPath = sanitizePath(file.path);
    if (!relPath) {
      errors.push({ path: file.path, error: 'Invalid path' });
      continue;
    }
    const fullPath = path.join(baseDir, relPath);
    const dir = path.dirname(fullPath);
    if (!fullPath.startsWith(baseDir)) {
      errors.push({ path: relPath, error: 'Path escapes project dir' });
      continue;
    }
    try {
      await fs.mkdir(dir, { recursive: true });
      await fs.writeFile(fullPath, file.content ?? '', 'utf-8');
      written.push(relPath);
    } catch (e) {
      errors.push({ path: relPath, error: e.message });
    }
  }

  return { written, errors };
}

/**
 * List relative paths of files in generated/<projectId>/.
 * @param {string} projectId
 * @returns {Promise<string[]>}
 */
export async function listGeneratedFiles(projectId) {
  const baseDir = path.join(GENERATED_ROOT, projectId);
  const out = [];
  try {
    await walk(baseDir, baseDir, out);
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
  }
  return out;
}

async function walk(dir, baseDir, acc) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  for (const ent of entries) {
    const full = path.join(dir, ent.name);
    const rel = path.relative(baseDir, full).replace(/\\/g, '/');
    if (ent.isDirectory()) await walk(full, baseDir, acc);
    else acc.push(rel);
  }
}

/**
 * Absolute path to generated project folder (for download zip or display).
 */
export function getGeneratedDir(projectId) {
  return path.join(GENERATED_ROOT, projectId);
}
