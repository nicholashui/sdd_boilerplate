import { runGit } from './git.mjs';
import { matchesAny, pathMatches, normalizeRepositoryPath } from './path-pattern.mjs';
import { isGovernedPath, validateSpecificationRepository } from './spec-validator.mjs';

function parseNullDelimited(value) {
  return value.split('\0').filter(Boolean).map(normalizeRepositoryPath);
}

async function hasHead() {
  return (await runGit(['rev-parse', '--verify', 'HEAD'], { allowFailure: true })).ok;
}

async function listStagedChanges() {
  const result = await runGit(['diff', '--cached', '--name-only', '-z', '--diff-filter=ACMRD'], { trim: false });
  return parseNullDelimited(result.stdout);
}

async function listWorkingChanges() {
  const changes = new Set();
  if (await hasHead()) {
    const diff = await runGit(['diff', '--name-only', '-z', '--diff-filter=ACMRD', 'HEAD'], { trim: false });
    for (const file of parseNullDelimited(diff.stdout)) changes.add(file);
  } else {
    const tracked = await runGit(['ls-files', '-z'], { trim: false });
    for (const file of parseNullDelimited(tracked.stdout)) changes.add(file);
  }
  const untracked = await runGit(['ls-files', '--others', '--exclude-standard', '-z'], { trim: false });
  for (const file of parseNullDelimited(untracked.stdout)) changes.add(file);
  return [...changes].sort();
}

async function listCiChanges(options) {
  if (options.changedFiles?.length > 0) return [...new Set(options.changedFiles.map(normalizeRepositoryPath))].sort();

  const environmentFiles = process.env.SDD_CHANGED_FILES;
  if (environmentFiles) {
    let values;
    try {
      const parsed = JSON.parse(environmentFiles);
      values = Array.isArray(parsed) ? parsed : null;
    } catch {
      values = environmentFiles.split(/\r?\n/).filter(Boolean);
    }
    if (!values) throw new Error('SDD_CHANGED_FILES must be a JSON array or newline-delimited paths.');
    return [...new Set(values.map(normalizeRepositoryPath))].sort();
  }

  const base = options.base || process.env.SDD_BASE_SHA;
  const head = options.head || process.env.SDD_HEAD_SHA || 'HEAD';
  if (base && !/^0+$/.test(base)) {
    const result = await runGit(['diff', '--name-only', '-z', '--diff-filter=ACMRD', base, head], { trim: false });
    return parseNullDelimited(result.stdout);
  }

  const parent = await runGit(['rev-parse', '--verify', `${head}^`], { allowFailure: true });
  if (parent.ok) {
    const result = await runGit(['diff', '--name-only', '-z', '--diff-filter=ACMRD', parent.stdout, head], { trim: false });
    return parseNullDelimited(result.stdout);
  }
  const tracked = await runGit(['ls-files', '-z'], { trim: false });
  return parseNullDelimited(tracked.stdout);
}

export async function collectChangedFiles(mode, options = {}) {
  if (options.changedFiles?.length > 0) return [...new Set(options.changedFiles.map(normalizeRepositoryPath))].sort();
  if (mode === 'staged') return listStagedChanges();
  if (mode === 'ci' || mode === 'deployment') return listCiChanges(options);
  return listWorkingChanges();
}

function packageMatchesPath(specPackage, repositoryPath) {
  return (specPackage.traceability?.tasks ?? []).some((task) => (
    [...(task.code_paths ?? []), ...(task.test_paths ?? [])].some((pattern) => {
      try {
        return pathMatches(pattern, repositoryPath);
      } catch {
        return false;
      }
    })
  ));
}

function allowedStatesForMode(config, mode) {
  if (mode === 'ci') return config.ci_states;
  if (mode === 'deployment') return config.deployment_states;
  return config.precommit_states;
}

export async function evaluateSpecGate(snapshot, changedFiles, mode = 'working') {
  const repositoryReport = await validateSpecificationRepository(snapshot);
  const errors = [...repositoryReport.errors];
  const warnings = [...repositoryReport.warnings];
  const config = repositoryReport.config;
  if (!config) return { passed: false, errors, warnings, changedFiles, governedFiles: [], coverage: [] };

  const governedFiles = changedFiles.filter((file) => isGovernedPath(config, file));
  const allowedStates = new Set(allowedStatesForMode(config, mode));
  const stateEligiblePackages = repositoryReport.packages.filter((item) => item.errors.length === 0 && allowedStates.has(item.state));
  if (mode === 'deployment') {
    for (const item of stateEligiblePackages.filter((specPackage) => !specPackage.approvalScopes.includes('deployment'))) {
      errors.push(`${item.slug}: a current deployment approval is required before the deployment gate`);
    }
  }
  const eligiblePackages = stateEligiblePackages.filter((item) => mode !== 'deployment' || item.approvalScopes.includes('deployment'));
  const coverage = [];
  for (const file of governedFiles) {
    const matched = eligiblePackages.filter((item) => packageMatchesPath(item, file)).map((item) => item.slug);
    coverage.push({ path: file, packages: matched });
    if (matched.length === 0) {
      errors.push(`${file}: no validated specification in an allowed ${mode} state traces this governed change`);
    }
  }

  if (governedFiles.length > 0 && eligiblePackages.length === 0) {
    errors.push(`No valid change package is in an allowed ${mode} state (${[...allowedStates].join(', ')}).`);
  }
  return {
    passed: errors.length === 0,
    mode,
    errors,
    warnings,
    changedFiles,
    governedFiles,
    eligiblePackages: eligiblePackages.map((item) => ({ slug: item.slug, state: item.state })),
    coverage,
  };
}