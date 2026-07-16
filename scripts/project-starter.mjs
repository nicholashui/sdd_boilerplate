import { access, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { ensureDirectory, PROJECT_ROOT, readJson } from './lib/fs-safe.mjs';

const REQUIRED_DIRECTORIES = [
  'sources',
  'external/sources',
  'scripts/adapters',
  'scripts/lib',
  'rules',
  'skills/planning',
  'skills/implementation',
  'skills/testing',
  'skills/review',
  'skills/security',
  'skills/memory',
  'skills/lifecycle',
  'hooks/scripts',
  'mcp-configs/optional',
  'memory/reflections',
  'reviews',
  'suggestions/pending',
  'suggestions/approved',
  'suggestions/rejected',
  'docs/framework',
  'docs/attribution',
  'examples/sdd-feature-workflow',
  'examples/self-review-workflow',
  'examples/skill-suggestion-workflow',
  'examples/cross-agent-sync-workflow',
  'tests/fixtures',
  'specs/changes',
  'specs/templates',
  'specs/schemas',
  'specs/ledger',
  'specs/framework',
];

function runNode(args, label) {
  console.log(`\n==> ${label}`);
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, {
      cwd: PROJECT_ROOT,
      env: process.env,
      shell: false,
      stdio: 'inherit',
      windowsHide: true,
    });
    child.on('error', reject);
    child.on('exit', (code, signal) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`${label} failed${signal ? ` with signal ${signal}` : ` with exit code ${code}`}.`));
      }
    });
  });
}

async function runScriptIfPresent(relativeScript, args = []) {
  const fullPath = join(PROJECT_ROOT, relativeScript);
  try {
    await access(fullPath);
  } catch (error) {
    if (error.code === 'ENOENT') {
      return false;
    }
    throw error;
  }
  await runNode([relativeScript, ...args], `node ${relativeScript} ${args.join(' ')}`.trim());
  return true;
}

async function runTests() {
  const entries = await readdir(join(PROJECT_ROOT, 'tests'), { withFileTypes: true });
  const testFiles = entries
    .filter((entry) => entry.isFile() && entry.name.endsWith('.test.mjs'))
    .map((entry) => `tests/${entry.name}`)
    .sort();
  if (testFiles.length === 0) {
    throw new Error('No tests/*.test.mjs files were found.');
  }
  await runNode(['--test', ...testFiles], 'npm run test');
}

export async function bootstrap() {
  await runNode(['scripts/doctor.mjs'], 'npm run doctor');
  await runNode(['scripts/source-download.mjs'], 'npm run sources:download');
  await runNode(['scripts/source-audit.mjs'], 'npm run sources:audit');
  await runNode(['scripts/security.mjs'], 'npm run security');
  await runNode(['scripts/sync.mjs', '--dry-run'], 'npm run sync -- --dry-run');
  await runTests();
  console.log('\nproject_starter bootstrap complete.');
}

export async function initialize() {
  await Promise.all(REQUIRED_DIRECTORIES.map((directory) => ensureDirectory(directory)));
  await runScriptIfPresent('scripts/framework-migrate.mjs');
  await runScriptIfPresent('scripts/sync.mjs');
  await runScriptIfPresent('scripts/install-hooks.mjs');
  console.log('Project initialization complete.');
}

async function formatCheck() {
  await Promise.all([
    readJson('package.json'),
    readJson('sources/manifest.json'),
    readJson('sources/docs-manifest.json'),
  ]);
  console.log('Format check OK. JSON files parse and no formatter dependency is required.');
}

export async function main(args = process.argv.slice(2)) {
  const [command = 'help', ...rest] = args;
  if (command === 'bootstrap') {
    if (rest.length > 0) {
      throw new Error('bootstrap does not accept arguments.');
    }
    return bootstrap();
  }
  if (command === 'create') {
    return runNode(['scripts/create-project.mjs', ...rest], 'npm run create');
  }
  if (command === 'init') {
    if (rest.length > 0) {
      throw new Error('init does not accept arguments.');
    }
    return initialize();
  }
  if (command === 'format') {
    if (rest.length > 0) {
      throw new Error('format does not accept arguments.');
    }
    return formatCheck();
  }
  console.log('Usage: node scripts/project-starter.mjs <bootstrap|create|init|format>');
  if (command !== 'help') {
    throw new Error(`Unknown command: ${command}`);
  }
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}