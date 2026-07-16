import { access, cp, mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, relative, resolve } from 'node:path';
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { PROJECT_ROOT } from './lib/fs-safe.mjs';

const DEFAULT_PURPOSE = 'AI coding-agent starter repository';
const DEFAULT_STACK = 'Node.js 20+, plain JavaScript, no runtime dependencies for bootstrap scripts';
const EXCLUDED_PATHS = [
  '.git',
  'node_modules',
  'coverage',
  'external/sources',
  'external/docs',
  '.unispec/cache',
  '.unispec/tmp',
  'specs/changes',
  '.claude/agents',
  '.claude/settings',
  '.claude/system-prompts',
];

function requireValue(args, index, option) {
  const value = args[index + 1];
  if (!value || value.startsWith('--')) {
    throw new Error(`${option} requires a value.`);
  }
  return value;
}

export function parseCreateArgs(args) {
  const options = {
    name: 'project_starter_generated',
    purpose: DEFAULT_PURPOSE,
    stack: DEFAULT_STACK,
    download: true,
    force: false,
    outputPath: null,
  };
  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index];
    if (argument === '--name') {
      options.name = requireValue(args, index, argument);
      index += 1;
    } else if (argument === '--path') {
      options.outputPath = requireValue(args, index, argument);
      index += 1;
    } else if (argument === '--purpose') {
      options.purpose = requireValue(args, index, argument);
      index += 1;
    } else if (argument === '--stack') {
      options.stack = requireValue(args, index, argument);
      index += 1;
    } else if (argument === '--no-download') {
      options.download = false;
    } else if (argument === '--force') {
      options.force = true;
    } else {
      throw new Error(`Unknown argument: ${argument}`);
    }
  }
  if (!/^[a-z0-9][a-z0-9._-]*$/.test(options.name)) {
    throw new Error('Project name must use lowercase letters, numbers, dots, underscores, or hyphens.');
  }
  options.outputPath = options.outputPath ?? `../${options.name}`;
  return options;
}

async function pathExists(target) {
  try {
    await access(target);
    return true;
  } catch (error) {
    if (error.code === 'ENOENT') {
      return false;
    }
    throw error;
  }
}

function validateTarget(target) {
  if (dirname(target) === target) {
    throw new Error('Refusing to create a project at a filesystem root.');
  }
  const fromSource = relative(PROJECT_ROOT, target);
  if (fromSource === '' || (!fromSource.startsWith('..') && !isAbsolute(fromSource))) {
    throw new Error('Target must be outside the current starter repository.');
  }
}

function shouldCopy(sourcePath) {
  const projectPath = relative(PROJECT_ROOT, sourcePath).replaceAll('\\', '/');
  return !EXCLUDED_PATHS.some((excluded) => projectPath === excluded || projectPath.startsWith(`${excluded}/`));
}

function runNode(target, args, label) {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(process.execPath, args, {
      cwd: target,
      env: process.env,
      shell: false,
      stdio: 'inherit',
      windowsHide: true,
    });
    child.on('error', reject);
    child.on('exit', (code) => {
      if (code === 0) {
        resolvePromise();
      } else {
        reject(new Error(`${label} failed with exit code ${code}.`));
      }
    });
  });
}

async function runIfPresent(target, script, args = []) {
  if (!await pathExists(resolve(target, script))) {
    return false;
  }
  await runNode(target, [script, ...args], script);
  return true;
}

async function rewriteMetadata(target, options) {
  const packagePath = resolve(target, 'package.json');
  const packageJson = JSON.parse(await readFile(packagePath, 'utf8'));
  packageJson.name = options.name;
  packageJson.description = options.purpose;
  await writeFile(packagePath, `${JSON.stringify(packageJson, null, 2)}\n`, 'utf8');

  const starterPath = resolve(target, 'project_starter.md');
  let starter = await readFile(starterPath, 'utf8');
  starter = starter
    .replace(/\*\*Project name:\*\* `[^`]+`/, `**Project name:** \`${options.name}\``)
    .replace(/\*\*Purpose:\*\* .+/, `**Purpose:** ${options.purpose}`);
  await writeFile(starterPath, starter, 'utf8');

  await writeFile(resolve(target, 'project.json'), `${JSON.stringify({
    name: options.name,
    purpose: options.purpose,
    stack: options.stack,
    generated_from: 'project_starter.md',
  }, null, 2)}\n`, 'utf8');
  await writeFile(resolve(target, 'sources/source-lock.json'), `${JSON.stringify({
    schema_version: '1.0',
    generated_at: null,
    sources: [],
    failures: [],
  }, null, 2)}\n`, 'utf8');
}

export async function createProject(args = process.argv.slice(2)) {
  const options = parseCreateArgs(args);
  const target = resolve(process.cwd(), options.outputPath);
  validateTarget(target);

  if (await pathExists(target)) {
    const targetStats = await stat(target);
    if (!targetStats.isDirectory()) {
      throw new Error(`Target exists and is not a directory: ${target}`);
    }
    const entries = await readdir(target);
    if (entries.length > 0 && !options.force) {
      throw new Error(`Target directory is not empty; use --force only after approval: ${target}`);
    }
  } else {
    await mkdir(target, { recursive: true });
  }

  await cp(PROJECT_ROOT, target, {
    recursive: true,
    force: options.force,
    errorOnExist: false,
    filter: shouldCopy,
  });
  await Promise.all([
    mkdir(resolve(target, 'specs/changes'), { recursive: true }),
    mkdir(resolve(target, 'external/sources'), { recursive: true }),
  ]);
  await rewriteMetadata(target, options);
  await runIfPresent(target, 'scripts/framework-migrate.mjs');
  await runIfPresent(target, 'scripts/sync.mjs');
  if (await pathExists(resolve(target, '.git'))) {
    await runIfPresent(target, 'scripts/install-hooks.mjs');
  }

  if (options.download) {
    await runIfPresent(target, 'scripts/source-download.mjs');
  }
  await runIfPresent(target, 'scripts/source-audit.mjs');

  console.log(`\nCreated ${options.name} at ${target}`);
  console.log(`Purpose: ${options.purpose}`);
  console.log(`Stack: ${options.stack}`);
  if (!options.download) {
    console.log('Source download skipped by --no-download. Run npm run sources:download when ready.');
  }
  console.log('Next: cd into the project and run npm run bootstrap.');
  return { target, options };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  createProject().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}