import { rm, stat, symlink } from 'node:fs/promises';
import { dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  ensureDirectory,
  PROJECT_ROOT,
  resolveProjectPath,
  writeTextAtomic,
} from './lib/fs-safe.mjs';
import { isGitAvailable } from './lib/git.mjs';
import { loadSourceManifest } from './lib/manifest.mjs';

function nodeVersionIsSupported() {
  const major = Number.parseInt(process.versions.node.split('.')[0], 10);
  return Number.isInteger(major) && major >= 20;
}

async function checkDirectory(projectPath) {
  const target = await resolveProjectPath(projectPath, { mustExist: true });
  const targetStats = await stat(target);
  if (!targetStats.isDirectory()) {
    throw new Error(`${projectPath} is not a directory.`);
  }
}

async function checkWriteAccess() {
  const probePath = `.unispec/doctor-write-${process.pid}.tmp`;
  const target = await writeTextAtomic(probePath, 'ok\n');
  await rm(target, { force: true });
}

async function checkSymlinkSupport() {
  if (process.env.PROJECT_STARTER_SYNC_MODE !== 'symlink') {
    return 'not required (copy mode)';
  }
  const source = await writeTextAtomic(`.unispec/doctor-symlink-source-${process.pid}`, 'ok\n');
  const link = await resolveProjectPath(`.unispec/doctor-symlink-${process.pid}`);
  try {
    await symlink(source, link, 'file');
    return 'OK';
  } finally {
    await Promise.all([rm(source, { force: true }), rm(link, { force: true })]);
  }
}

export async function doctor() {
  const checks = [];
  checks.push(['Node', nodeVersionIsSupported(), process.versions.node]);
  checks.push(['Git', await isGitAvailable(), null]);

  try {
    await loadSourceManifest();
    checks.push(['Manifest', true, null]);
  } catch (error) {
    checks.push(['Manifest', false, error.message]);
  }

  try {
    await ensureDirectory('external');
    checks.push(['External dir', true, null]);
  } catch (error) {
    checks.push(['External dir', false, error.message]);
  }

  try {
    await checkDirectory('scripts');
    checks.push(['Scripts dir', true, null]);
  } catch (error) {
    checks.push(['Scripts dir', false, error.message]);
  }

  try {
    await checkWriteAccess();
    checks.push(['Write access', true, null]);
  } catch (error) {
    checks.push(['Write access', false, error.message]);
  }

  let symlinkStatus;
  try {
    symlinkStatus = await checkSymlinkSupport();
    checks.push(['Symlink', true, symlinkStatus]);
  } catch (error) {
    checks.push(['Symlink', false, error.message]);
  }

  console.log('project_starter doctor\n');
  for (const [name, passed, detail] of checks) {
    console.log(`${name}: ${passed ? 'OK' : 'FAIL'}${detail ? ` (${detail})` : ''}`);
  }
  console.log(`CWD: ${process.cwd()}`);
  console.log(`Project root: ${PROJECT_ROOT}`);
  console.log(`OS: ${process.platform}`);

  const passed = checks.every(([, result]) => result);
  console.log(`Result: ${passed ? 'OK' : 'FAIL'}`);
  if (!passed) {
    throw new Error('Doctor checks failed.');
  }
  return { passed, platform: process.platform, root: PROJECT_ROOT };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  doctor().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}