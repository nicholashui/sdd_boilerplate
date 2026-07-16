import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runExecutable } from '../scripts/lib/git.mjs';

export const ROOT = new URL('../', import.meta.url);

export async function readJson(projectPath) {
  return JSON.parse(await readFile(new URL(projectPath, ROOT), 'utf8'));
}

export async function createTempDirectory(prefix = 'project-starter-test-') {
  return mkdtemp(join(tmpdir(), prefix));
}

export async function removeDirectory(directory) {
  await rm(directory, { recursive: true, force: true });
}

export async function runNode(args, options = {}) {
  return runExecutable(process.execPath, args, {
    cwd: options.cwd ?? new URL('.', ROOT).pathname.replace(/^\/(.:)/, '$1'),
    allowFailure: options.allowFailure,
    trim: options.trim,
    env: options.env,
  });
}

export function createMemorySnapshot(files) {
  const entries = new Map(Object.entries(files).map(([path, content]) => [path.replaceAll('\\', '/'), content]));
  return {
    kind: 'memory',
    async listFiles() {
      return [...entries.keys()].sort();
    },
    async readText(path) {
      const content = entries.get(path.replaceAll('\\', '/'));
      if (content === undefined) {
        const error = new Error(`ENOENT: ${path}`);
        error.code = 'ENOENT';
        throw error;
      }
      return content;
    },
    async hasFile(path) {
      return entries.has(path.replaceAll('\\', '/'));
    },
  };
}

export async function initializeGitRepository(directory) {
  await runExecutable('git', ['init'], { cwd: directory });
  await runExecutable('git', ['config', 'user.name', 'SDD Test'], { cwd: directory });
  await runExecutable('git', ['config', 'user.email', 'sdd-test@example.invalid'], { cwd: directory });
}

export async function writeJson(path, value) {
  await writeFile(path, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}