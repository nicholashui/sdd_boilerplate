import { readFile, readdir } from 'node:fs/promises';
import { relative } from 'node:path';
import { PROJECT_ROOT, resolveProjectPath } from './fs-safe.mjs';
import { runGit } from './git.mjs';
import { normalizeRepositoryPath } from './path-pattern.mjs';

const EXCLUDED_DIRECTORIES = new Set(['.git', 'node_modules', 'coverage']);
const MAX_FILES = 100_000;

async function listWorkingFiles() {
  const files = [];
  const stack = [PROJECT_ROOT];
  while (stack.length > 0) {
    const current = stack.pop();
    const entries = await readdir(current, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = `${current}/${entry.name}`;
      const projectPath = relative(PROJECT_ROOT, fullPath).replaceAll('\\', '/');
      if (entry.isSymbolicLink()) {
        continue;
      }
      if (entry.isDirectory()) {
        if (!EXCLUDED_DIRECTORIES.has(entry.name)
          && projectPath !== 'external/sources'
          && !projectPath.startsWith('external/sources/')) {
          stack.push(fullPath);
        }
      } else if (entry.isFile()) {
        files.push(projectPath);
        if (files.length > MAX_FILES) {
          throw new Error(`Snapshot exceeds ${MAX_FILES} files.`);
        }
      }
    }
  }
  return files.sort();
}

export function createWorkingTreeSnapshot() {
  let filesPromise;
  return {
    kind: 'working-tree',
    async listFiles() {
      filesPromise ??= listWorkingFiles();
      return filesPromise;
    },
    async readText(projectPath) {
      const normalized = normalizeRepositoryPath(projectPath);
      const target = await resolveProjectPath(normalized, { mustExist: true });
      return readFile(target, 'utf8');
    },
    async hasFile(projectPath) {
      const normalized = normalizeRepositoryPath(projectPath);
      return (await this.listFiles()).includes(normalized);
    },
  };
}

export function createGitIndexSnapshot() {
  let filesPromise;
  return {
    kind: 'git-index',
    async listFiles() {
      filesPromise ??= runGit(['ls-files', '-z'], { trim: false }).then((result) => (
        result.stdout.split('\0').filter(Boolean).map(normalizeRepositoryPath).sort()
      ));
      return filesPromise;
    },
    async readText(projectPath) {
      const normalized = normalizeRepositoryPath(projectPath);
      const result = await runGit(['show', `:${normalized}`], { trim: false });
      return result.stdout;
    },
    async hasFile(projectPath) {
      const normalized = normalizeRepositoryPath(projectPath);
      return (await this.listFiles()).includes(normalized);
    },
  };
}