import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import test from 'node:test';
import { parseDownloadArgs, publishDirectory } from '../scripts/source-download.mjs';
import { validateGitUrl } from '../scripts/lib/git.mjs';
import { selectSources } from '../scripts/lib/manifest.mjs';
import { createTempDirectory, readJson, removeDirectory } from './helpers.mjs';

test('download arguments support required modes', () => {
  assert.deepEqual(parseDownloadArgs(['--profile', 'core', '--dry-run', '--strict']), {
    profile: 'core',
    dryRun: true,
    strict: true,
    check: false,
    update: false,
  });
  assert.throws(() => parseDownloadArgs(['--profile', 'invalid']), /Unknown source profile/);
  assert.throws(() => parseDownloadArgs(['--unknown']), /Unknown argument/);
});

test('only credential-free HTTPS GitHub clone URLs are accepted', () => {
  assert.equal(validateGitUrl('https://github.com/example/repo.git'), 'https://github.com/example/repo.git');
  assert.throws(() => validateGitUrl('http://github.com/example/repo.git'), /Only HTTPS/);
  assert.throws(() => validateGitUrl('https://user:secret@github.com/example/repo.git'), /credential-free/);
  assert.throws(() => validateGitUrl('https://example.com/repo.git'), /Only HTTPS GitHub/);
});

test('profiles never select disabled archived sources', async () => {
  const manifest = await readJson('sources/manifest.json');
  for (const profile of ['all', 'core', 'official', 'discovery']) {
    assert.ok(selectSources(manifest, profile).every((source) => source.enabled));
  }
  assert.deepEqual(selectSources(manifest, 'core').map((source) => source.id), ['ecc']);
});

test('completed clone directories publish as one target', async () => {
  const parent = await createTempDirectory('sdd-publish-');
  const source = join(parent, 'source.partial');
  const target = join(parent, 'target');
  try {
    await mkdir(source);
    await writeFile(join(source, 'marker.txt'), 'complete\n');
    await publishDirectory(source, target);
    assert.equal(await readFile(join(target, 'marker.txt'), 'utf8'), 'complete\n');
    await assert.rejects(readFile(join(source, 'marker.txt'), 'utf8'));
  } finally {
    await removeDirectory(parent);
  }
});