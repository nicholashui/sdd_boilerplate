import assert from 'node:assert/strict';
import test from 'node:test';
import { loadSourceManifest, selectSources, validateSourceManifest } from '../scripts/lib/manifest.mjs';
import { readJson } from './helpers.mjs';

test('source manifest has exact enabled and archived selection', async () => {
  const manifest = await loadSourceManifest();
  assert.equal(manifest.sources.length, 27);
  assert.equal(selectSources(manifest).length, 26);
  assert.equal(manifest.sources.filter((source) => !source.enabled).length, 1);
  assert.equal(manifest.sources.find((source) => !source.enabled).priority, 'archived');
  assert.equal(new Set(manifest.sources.map((source) => source.id)).size, 27);
  assert.ok(manifest.sources.every((source) => source.target.startsWith('external/sources/')));
});

test('source manifest validation rejects duplicate ids and unsafe targets', async () => {
  const manifest = structuredClone(await readJson('sources/manifest.json'));
  manifest.sources[1].id = manifest.sources[0].id;
  manifest.sources[1].target = '../escape';
  const errors = validateSourceManifest(manifest);
  assert.ok(errors.some((error) => error.includes('duplicate source id')));
  assert.ok(errors.some((error) => error.includes('target must start')));
});

test('documentation manifest has five enabled references', async () => {
  const manifest = await readJson('sources/docs-manifest.json');
  assert.equal(manifest.schema_version, '1.0');
  assert.equal(manifest.docs.length, 5);
  assert.ok(manifest.docs.every((item) => item.enabled && item.url.startsWith('https://')));
});