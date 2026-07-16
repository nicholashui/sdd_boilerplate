import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { checkFrameworkMigration } from '../scripts/framework-migrate.mjs';
import { createMemorySnapshot, readJson } from './helpers.mjs';

function digest(content) {
  return `sha256:${createHash('sha256').update(content).digest('hex')}`;
}

test('migrated framework is byte-identical and digest-locked', async () => {
  const [source, target, lock] = await Promise.all([
    readFile(new URL('../sdd_framework.md', import.meta.url)),
    readFile(new URL('../specs/framework/unispec-v3.md', import.meta.url)),
    readJson('specs/framework/migration-lock.json'),
  ]);
  assert.deepEqual(target, source);
  assert.equal(lock.source_digest, digest(source));
  assert.equal(lock.target_digest, digest(target));
  assert.equal(lock.authority_mode, 'native-authoritative');
  await assert.doesNotReject(checkFrameworkMigration());
});

test('snapshot framework drift is rejected without rewriting files', async () => {
  const [source, target, lock] = await Promise.all([
    readFile(new URL('../sdd_framework.md', import.meta.url), 'utf8'),
    readFile(new URL('../specs/framework/unispec-v3.md', import.meta.url), 'utf8'),
    readFile(new URL('../specs/framework/migration-lock.json', import.meta.url), 'utf8'),
  ]);
  const snapshot = createMemorySnapshot({
    'sdd_framework.md': `${source}\nSTAGED DRIFT\n`,
    'specs/framework/unispec-v3.md': target,
    'specs/framework/migration-lock.json': lock,
  });
  await assert.rejects(
    checkFrameworkMigration({ snapshot }),
    /not byte-for-byte identical[\s\S]*source digest differs/,
  );
});