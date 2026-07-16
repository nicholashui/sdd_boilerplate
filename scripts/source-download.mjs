import { lstat, readdir, rename, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import {
  ensureDirectory,
  PROJECT_ROOT,
  resolveProjectPath,
  writeJsonAtomic,
} from './lib/fs-safe.mjs';
import {
  cloneRepository,
  readRepositoryMetadata,
  updateRepository,
} from './lib/git.mjs';
import { loadSourceManifest, selectSources, SOURCE_PROFILES } from './lib/manifest.mjs';
import { printSourceSummary, summarizeSourceResults } from './lib/report.mjs';

const LICENSE_PATTERN = /^(licen[cs]e|copying|notice)(\..*)?$/i;
const PACKAGE_FILES = new Set(['package.json', 'pyproject.toml', 'cargo.toml', 'go.mod', 'pom.xml', 'build.gradle']);

export function parseDownloadArgs(args) {
  const options = {
    profile: 'all',
    dryRun: false,
    strict: false,
    check: false,
    update: false,
  };
  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index];
    if (argument === '--profile') {
      options.profile = args[index + 1];
      index += 1;
    } else if (argument === '--dry-run') {
      options.dryRun = true;
    } else if (argument === '--strict') {
      options.strict = true;
    } else if (argument === '--check') {
      options.check = true;
    } else if (argument === '--update') {
      options.update = true;
    } else {
      throw new Error(`Unknown argument: ${argument}`);
    }
  }
  if (!SOURCE_PROFILES.has(options.profile)) {
    throw new Error(`Unknown source profile: ${options.profile}`);
  }
  return options;
}

async function inspectRootFiles(target) {
  const entries = await readdir(target, { withFileTypes: true });
  const files = entries.filter((entry) => entry.isFile()).map((entry) => entry.name);
  return {
    license_files: files.filter((file) => LICENSE_PATTERN.test(file)).sort(),
    package_files: files.filter((file) => PACKAGE_FILES.has(file.toLowerCase())).sort(),
  };
}

export async function publishDirectory(source, target, attempts = 6) {
  let lastError;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      await rename(source, target);
      return;
    } catch (error) {
      lastError = error;
      if (!['EPERM', 'EBUSY', 'EACCES'].includes(error.code) || attempt === attempts - 1) {
        throw error;
      }
      await delay(100 * (2 ** attempt));
    }
  }
  throw lastError;
}

async function inspectSource(source, target, status) {
  const [metadata, rootFiles] = await Promise.all([
    readRepositoryMetadata(target),
    inspectRootFiles(target),
  ]);
  const warnings = [];
  if (metadata.resolved_url !== source.url) {
    warnings.push(`Remote resolved to ${metadata.resolved_url}.`);
  }
  return {
    id: source.id,
    name: source.name,
    url: source.url,
    ...metadata,
    target: source.target,
    status,
    ...rootFiles,
    quarantine: source.quarantine,
    import_policy: source.import_policy,
    warnings,
  };
}

async function processSource(source, options) {
  const target = await resolveProjectPath(source.target);
  if (options.dryRun) {
    console.log(`[dry-run] ${source.id}: clone or fast-forward ${source.url} -> ${source.target}`);
    return { id: source.id, status: 'planned' };
  }

  let targetStats;
  try {
    targetStats = await lstat(target);
  } catch (error) {
    if (error.code !== 'ENOENT') {
      throw error;
    }
  }

  if (!targetStats) {
    if (options.check) {
      throw new Error(`Source target is missing: ${source.target}`);
    }
    const partialProjectPath = `${source.target}.partial-${process.pid}-${Date.now()}`;
    const partialTarget = await resolveProjectPath(partialProjectPath);
    try {
      await cloneRepository(source.url, partialTarget);
      await publishDirectory(partialTarget, target);
    } catch (error) {
      await rm(partialTarget, { recursive: true, force: true }).catch(() => {});
      throw error;
    }
    return inspectSource(source, target, 'downloaded');
  }
  if (!targetStats.isDirectory()) {
    throw new Error(`Source target is not a directory: ${source.target}`);
  }

  const gitDirectory = join(target, '.git');
  let gitStats;
  try {
    gitStats = await lstat(gitDirectory);
  } catch (error) {
    if (error.code !== 'ENOENT') {
      throw error;
    }
  }
  if (!gitStats) {
    throw new Error(`Source target is not a Git repository: ${source.target}`);
  }
  if (!options.check) {
    await updateRepository(target);
  }
  return inspectSource(source, target, options.check ? 'checked' : 'updated');
}

export async function downloadSources(args = process.argv.slice(2)) {
  const options = parseDownloadArgs(args);
  const manifest = await loadSourceManifest();
  const selected = selectSources(manifest, options.profile);
  await ensureDirectory(manifest.download_root);

  const results = [];
  const failures = [];
  for (const source of selected) {
    try {
      const result = await processSource(source, options);
      results.push(result);
      if (!options.dryRun) {
        console.log(`${source.id}: ${result.status}`);
      }
    } catch (error) {
      const failure = {
        id: source.id,
        name: source.name,
        url: source.url,
        target: source.target,
        priority: source.priority,
        error: error.message,
      };
      failures.push(failure);
      results.push(failure);
      console.error(`${source.id}: FAILED - ${error.message}`);
    }
  }

  const skipped = manifest.sources.length - selected.length;
  const summary = summarizeSourceResults(results, skipped);
  printSourceSummary(summary);
  if (!options.dryRun) {
    await writeJsonAtomic('sources/source-lock.json', {
      schema_version: '1.0',
      generated_at: new Date().toISOString(),
      profile: options.profile,
      sources: results.filter((result) => !result.error),
      failures,
    });
  }

  const fatalFailures = failures.filter((failure) => failure.priority === 'required' || options.strict);
  if (fatalFailures.length > 0) {
    throw new Error(`${fatalFailures.length} source download(s) failed.`);
  }
  return { results, failures, summary };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  downloadSources().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}