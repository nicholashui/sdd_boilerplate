import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { ensureDirectory, PROJECT_ROOT } from './fs-safe.mjs';

const execFileAsync = promisify(execFile);
const MAX_OUTPUT_BYTES = 10 * 1024 * 1024;

export function validateGitUrl(value) {
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(`Invalid Git URL: ${value}`);
  }
  if (parsed.protocol !== 'https:' || parsed.hostname.toLowerCase() !== 'github.com') {
    throw new Error(`Only HTTPS GitHub URLs are allowed: ${value}`);
  }
  if (!parsed.pathname.endsWith('.git') || parsed.username || parsed.password) {
    throw new Error(`Git URL must be credential-free and end in .git: ${value}`);
  }
  return parsed.toString();
}

export async function runExecutable(command, args, options = {}) {
  try {
    const result = await execFileAsync(command, args, {
      cwd: options.cwd ?? PROJECT_ROOT,
      encoding: 'utf8',
      maxBuffer: MAX_OUTPUT_BYTES,
      shell: false,
      windowsHide: true,
      env: options.env ?? process.env,
    });
    return {
      ok: true,
      stdout: options.trim === false ? result.stdout : result.stdout.trim(),
      stderr: options.trim === false ? result.stderr : result.stderr.trim(),
    };
  } catch (error) {
    const result = {
      ok: false,
      code: error.code,
      stdout: options.trim === false ? String(error.stdout ?? '') : String(error.stdout ?? '').trim(),
      stderr: options.trim === false ? String(error.stderr ?? error.message) : String(error.stderr ?? error.message).trim(),
    };
    if (options.allowFailure) {
      return result;
    }
    const detail = result.stderr || result.stdout || `exit ${result.code}`;
    throw new Error(`${command} ${args.join(' ')} failed: ${detail}`);
  }
}

export async function runGit(args, options = {}) {
  const hooksPath = await ensureDirectory('.unispec/disabled-hooks');
  return runExecutable('git', [
    '-c',
    `core.hooksPath=${hooksPath}`,
    '-c',
    'core.longpaths=true',
    ...args,
  ], options);
}

export async function isGitAvailable() {
  const result = await runExecutable('git', ['--version'], { allowFailure: true });
  return result.ok;
}

export async function cloneRepository(url, target) {
  validateGitUrl(url);
  return runGit(['clone', '--depth', '1', '--', url, target]);
}

export async function updateRepository(target) {
  await runGit(['-C', target, 'fetch', '--depth', '1', 'origin']);
  await runGit(['-C', target, 'pull', '--ff-only']);
}

export async function readRepositoryMetadata(target) {
  const [resolvedUrl, commit, branch, lastCommitAt, lastCommitSubject] = await Promise.all([
    runGit(['-C', target, 'remote', 'get-url', 'origin']),
    runGit(['-C', target, 'rev-parse', 'HEAD']),
    runGit(['-C', target, 'branch', '--show-current']),
    runGit(['-C', target, 'log', '-1', '--format=%cI']),
    runGit(['-C', target, 'log', '-1', '--format=%s']),
  ]);
  return {
    resolved_url: resolvedUrl.stdout,
    commit: commit.stdout,
    branch: branch.stdout,
    last_commit_at: lastCommitAt.stdout,
    last_commit_subject: lastCommitSubject.stdout,
  };
}