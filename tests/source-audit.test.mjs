import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { generateSourceAudit } from '../scripts/source-audit.mjs';
import { readJson } from './helpers.mjs';

test('source audit emits one complete section per manifest source', async () => {
  const result = await generateSourceAudit();
  const [audit, manifest] = await Promise.all([
    readFile(new URL('../docs/source-audit.md', import.meta.url), 'utf8'),
    readJson('sources/manifest.json'),
  ]);
  assert.equal(result.sourceCount, 27);
  for (const source of manifest.sources) {
    assert.equal((audit.match(new RegExp(`^## ${source.id}$`, 'gm')) ?? []).length, 1);
  }
  for (const field of ['Name', 'URL', 'Target', 'Status', 'Commit', 'Branch', 'License files', 'Package files', 'Priority', 'Tier', 'Quarantine', 'Import policy', 'Purpose', 'Selected components', 'Rejected components', 'Security notes']) {
    assert.equal((audit.match(new RegExp(`^- ${field}:`, 'gm')) ?? []).length, 27);
  }
});