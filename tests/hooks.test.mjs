import assert from 'node:assert/strict';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import test from 'node:test';
import { installHooks } from '../scripts/install-hooks.mjs';
import { runExecutable } from '../scripts/lib/git.mjs';
import { createTempDirectory, initializeGitRepository, removeDirectory } from './helpers.mjs';

test('hook installer configures only repository-local hooks path', async () => {
  const directory = await createTempDirectory('sdd-hook-install-');
  try {
    await initializeGitRepository(directory);
    await mkdir(join(directory, '.githooks'), { recursive: true });
    await writeFile(join(directory, '.githooks', 'pre-commit'), '#!/bin/sh\nexit 0\n', 'utf8');
    const result = await installHooks({ root: directory });
    assert.equal(result.hooksPath, '.githooks');
    const configured = await runExecutable('git', ['config', '--local', '--get', 'core.hooksPath'], { cwd: directory });
    assert.equal(configured.stdout, '.githooks');
  } finally {
    await removeDirectory(directory);
  }
});

test('pre-commit hook invokes staged SDD and framework checks', async () => {
  const [shellHook, nodeHook] = await Promise.all([
    readFile(new URL('../.githooks/pre-commit', import.meta.url), 'utf8'),
    readFile(new URL('../hooks/scripts/pre-commit.mjs', import.meta.url), 'utf8'),
  ]);
  assert.match(shellHook, /hooks\/scripts\/pre-commit\.mjs/);
  assert.match(nodeHook, /createGitIndexSnapshot/);
  assert.match(nodeHook, /--staged/);
});