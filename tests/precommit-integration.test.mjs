import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import test from 'node:test';
import { createProject } from '../scripts/create-project.mjs';
import { installHooks } from '../scripts/install-hooks.mjs';
import { runExecutable } from '../scripts/lib/git.mjs';
import { createTempDirectory, initializeGitRepository, removeDirectory } from './helpers.mjs';

async function runNode(directory, ...args) {
  return runExecutable(process.execPath, args, { cwd: directory });
}

async function updateDescription(directory, description) {
  const path = join(directory, 'package.json');
  const packageJson = JSON.parse(await readFile(path, 'utf8'));
  packageJson.description = description;
  await writeFile(path, `${JSON.stringify(packageJson, null, 2)}\n`, 'utf8');
}

test('pre-commit blocks untraced code and accepts a traced implementation', async () => {
  const parent = await createTempDirectory('sdd-precommit-integration-');
  const target = join(parent, 'generated');
  try {
    await createProject([
      '--name', 'precommit-integration',
      '--path', target,
      '--purpose', 'Pre-commit integration test',
      '--stack', 'Node.js 20+',
      '--no-download',
    ]);
    await initializeGitRepository(target);
    await runExecutable('git', ['add', '.'], { cwd: target });
    await runExecutable('git', ['-c', 'core.hooksPath=NUL', 'commit', '-m', 'baseline'], { cwd: target });
    await installHooks({ root: target });
    const baseline = (await runExecutable('git', ['rev-parse', 'HEAD'], { cwd: target })).stdout;

    await updateDescription(target, 'Untraced implementation');
    await runExecutable('git', ['add', 'package.json'], { cwd: target });
    const blocked = await runExecutable('git', ['commit', '-m', 'untraced'], { cwd: target, allowFailure: true });
    assert.equal(blocked.ok, false);
    assert.match(`${blocked.stdout}\n${blocked.stderr}`, /Pre-commit blocked|UNTRACED/);
    assert.equal((await runExecutable('git', ['rev-parse', 'HEAD'], { cwd: target })).stdout, baseline);
    await runExecutable('git', ['restore', '--staged', 'package.json'], { cwd: target });
    await runExecutable('git', ['restore', 'package.json'], { cwd: target });

    await runNode(target, 'scripts/spec-new.mjs', '--name', 'traced', '--owner', 'human:user', '--code-path', 'package.json', '--test-path', 'scripts/spec-new.mjs');
    await runNode(target, 'scripts/spec-transition.mjs', '--change', 'traced', '--to', 'clarifying', '--actor', 'human:user', '--reason', 'Clarify traced change');
    await runNode(target, 'scripts/spec-transition.mjs', '--change', 'traced', '--to', 'review_ready', '--actor', 'human:user', '--reason', 'Submit traced change');
    for (const scope of ['requirements', 'design', 'tasks']) {
      await runNode(target, 'scripts/spec-approve.mjs', '--change', 'traced', '--scope', scope, '--actor', 'human:user', '--reason', `${scope} reviewed`);
    }
    await runNode(target, 'scripts/spec-transition.mjs', '--change', 'traced', '--to', 'approved', '--actor', 'human:user', '--reason', 'Approvals complete');
    await runNode(target, 'scripts/spec-transition.mjs', '--change', 'traced', '--to', 'implementing', '--actor', 'human:user', '--reason', 'Begin traced implementation');
    await updateDescription(target, 'Traced implementation');
    await runExecutable('git', ['add', 'package.json', 'specs/changes/traced'], { cwd: target });
    const committed = await runExecutable('git', ['commit', '-m', 'traced'], { cwd: target, allowFailure: true });
    assert.equal(committed.ok, true, `${committed.stdout}\n${committed.stderr}`);
    assert.notEqual((await runExecutable('git', ['rev-parse', 'HEAD'], { cwd: target })).stdout, baseline);
  } finally {
    await removeDirectory(parent);
  }
});