import { chmod } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { PROJECT_ROOT, resolveProjectPath } from './lib/fs-safe.mjs';
import { runExecutable } from './lib/git.mjs';

export async function installHooks(options = {}) {
  const root = options.root ?? PROJECT_ROOT;
  const repositoryCheck = await runExecutable('git', ['rev-parse', '--show-toplevel'], { allowFailure: true, cwd: root });
  if (!repositoryCheck.ok) {
    throw new Error('Hook installation requires a Git repository.');
  }
  const hook = await resolveProjectPath('.githooks/pre-commit', { mustExist: true, root });
  if (process.platform !== 'win32') {
    await chmod(hook, 0o755);
  }
  await runExecutable('git', ['config', '--local', 'core.hooksPath', '.githooks'], { cwd: root });
  const configured = await runExecutable('git', ['config', '--local', '--get', 'core.hooksPath'], { cwd: root });
  if (configured.stdout !== '.githooks') {
    throw new Error(`Unexpected core.hooksPath value: ${configured.stdout}`);
  }
  console.log('Installed repository-local hooks from .githooks.');
  return { hooksPath: configured.stdout };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  installHooks().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}