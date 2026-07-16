import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { readJson, resolveProjectPath, writeJsonAtomic, writeTextAtomic } from './lib/fs-safe.mjs';
import { createGitIndexSnapshot } from './lib/spec-snapshot.mjs';

const SOURCE_PATH = 'sdd_framework.md';
const TARGET_PATH = 'specs/framework/unispec-v3.md';
const LOCK_PATH = 'specs/framework/migration-lock.json';

function sha256(content) {
  return `sha256:${createHash('sha256').update(content).digest('hex')}`;
}

async function readProjectFile(projectPath) {
  const target = await resolveProjectPath(projectPath, { mustExist: true });
  return readFile(target);
}

export async function checkFrameworkMigration(options = {}) {
  const [source, target, lockValue] = options.snapshot
    ? await Promise.all([
        options.snapshot.readText(SOURCE_PATH),
        options.snapshot.readText(TARGET_PATH),
        options.snapshot.readText(LOCK_PATH),
      ])
    : await Promise.all([
        readProjectFile(SOURCE_PATH),
        readProjectFile(TARGET_PATH),
        readJson(LOCK_PATH),
      ]);
  const lock = typeof lockValue === 'string' ? JSON.parse(lockValue) : lockValue;
  const sourceDigest = sha256(source);
  const targetDigest = sha256(target);
  const errors = [];
  const contentMatches = Buffer.isBuffer(source) && Buffer.isBuffer(target)
    ? source.equals(target)
    : source === target;
  if (!contentMatches) {
    errors.push('migrated framework is not byte-for-byte identical to the authoritative source');
  }
  if (lock.source_digest !== sourceDigest) {
    errors.push('source digest differs from migration lock');
  }
  if (lock.target_digest !== targetDigest) {
    errors.push('target digest differs from migration lock');
  }
  if (lock.authority_mode !== 'native-authoritative' || lock.authoritative_source !== SOURCE_PATH) {
    errors.push('migration lock does not declare sdd_framework.md as the native authority');
  }
  if (errors.length > 0) {
    throw new Error(`Framework migration check failed:\n- ${errors.join('\n- ')}`);
  }
  console.log(`Framework migration current: ${sourceDigest}`);
  return { sourceDigest, targetDigest };
}

export async function migrateFramework() {
  const source = await readProjectFile(SOURCE_PATH);
  const digest = sha256(source);
  await writeTextAtomic(TARGET_PATH, source);
  await writeJsonAtomic(LOCK_PATH, {
    schema_version: '1.0',
    framework: 'UniSpec',
    framework_version: '3.0',
    authority_mode: 'native-authoritative',
    authoritative_source: SOURCE_PATH,
    migrated_target: TARGET_PATH,
    source_digest: digest,
    target_digest: digest,
    migration_tool: 'scripts/framework-migrate.mjs',
    content_preservation: 'byte-for-byte',
  });
  console.log(`Migrated ${SOURCE_PATH} to ${TARGET_PATH}.`);
  console.log(`Digest: ${digest}`);
  return { digest };
}

export async function main(args = process.argv.slice(2)) {
  if (args.length === 0) {
    return migrateFramework();
  }
  if ((args.length === 1 && args[0] === '--check')
    || (args.length === 2 && args[0] === '--check' && args[1] === '--staged')) {
    return checkFrameworkMigration(args.includes('--staged') ? { snapshot: createGitIndexSnapshot() } : {});
  }
  throw new Error(`Unknown argument: ${args[0]}`);
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}