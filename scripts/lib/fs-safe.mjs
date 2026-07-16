import {
  access,
  lstat,
  mkdir,
  readFile,
  realpath,
  rename,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises';
import { dirname, isAbsolute, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const MODULE_DIR = dirname(fileURLToPath(import.meta.url));

export const PROJECT_ROOT = resolve(MODULE_DIR, '../..');
export const MAX_JSON_BYTES = 10 * 1024 * 1024;

function assertInside(root, candidate) {
  const relativePath = relative(root, candidate);
  if (relativePath === '' || (!relativePath.startsWith('..') && !isAbsolute(relativePath))) {
    return;
  }
  throw new Error(`Path escapes project root: ${candidate}`);
}

async function nearestExistingAncestor(candidate) {
  let current = candidate;
  while (true) {
    try {
      await lstat(current);
      return current;
    } catch (error) {
      if (error.code !== 'ENOENT') {
        throw error;
      }
      const parent = dirname(current);
      if (parent === current) {
        throw new Error(`No existing ancestor for path: ${candidate}`);
      }
      current = parent;
    }
  }
}

export async function resolveProjectPath(projectPath, options = {}) {
  const { root = PROJECT_ROOT, mustExist = false, allowRoot = false } = options;
  if (typeof projectPath !== 'string' || projectPath.length === 0 || projectPath.includes('\0')) {
    throw new TypeError('Project path must be a non-empty string without null bytes.');
  }
  if (isAbsolute(projectPath)) {
    throw new Error(`Absolute paths are not allowed: ${projectPath}`);
  }

  const resolvedRoot = resolve(root);
  const candidate = resolve(resolvedRoot, projectPath);
  assertInside(resolvedRoot, candidate);
  if (!allowRoot && candidate === resolvedRoot) {
    throw new Error('The project root cannot be used as an output target.');
  }

  const [realRoot, ancestor] = await Promise.all([
    realpath(resolvedRoot),
    nearestExistingAncestor(candidate),
  ]);
  const realAncestor = await realpath(ancestor);
  assertInside(realRoot, realAncestor);

  if (mustExist) {
    await access(candidate);
    const realCandidate = await realpath(candidate);
    assertInside(realRoot, realCandidate);
  }
  return candidate;
}

export async function ensureDirectory(projectPath, options = {}) {
  const target = await resolveProjectPath(projectPath, options);
  await mkdir(target, { recursive: true });
  return target;
}

export async function readJson(projectPath, options = {}) {
  const target = await resolveProjectPath(projectPath, { ...options, mustExist: true });
  const fileStats = await stat(target);
  const maxBytes = options.maxBytes ?? MAX_JSON_BYTES;
  if (!fileStats.isFile()) {
    throw new Error(`Expected a JSON file: ${projectPath}`);
  }
  if (fileStats.size > maxBytes) {
    throw new Error(`JSON file exceeds ${maxBytes} bytes: ${projectPath}`);
  }
  const content = await readFile(target, 'utf8');
  try {
    return JSON.parse(content);
  } catch (error) {
    throw new Error(`Invalid JSON in ${projectPath}: ${error.message}`);
  }
}

export async function writeTextAtomic(projectPath, content, options = {}) {
  const target = await resolveProjectPath(projectPath, options);
  await mkdir(dirname(target), { recursive: true });
  try {
    const targetStats = await lstat(target);
    if (targetStats.isSymbolicLink()) {
      throw new Error(`Refusing to replace symlink: ${projectPath}`);
    }
  } catch (error) {
    if (error.code !== 'ENOENT') {
      throw error;
    }
  }

  const temporary = `${target}.tmp-${process.pid}-${Date.now()}`;
  try {
    await writeFile(temporary, content, { encoding: 'utf8', mode: options.mode });
    await rename(temporary, target);
  } finally {
    await rm(temporary, { force: true }).catch(() => {});
  }
  return target;
}

export async function writeJsonAtomic(projectPath, value, options = {}) {
  return writeTextAtomic(projectPath, `${JSON.stringify(value, null, 2)}\n`, options);
}