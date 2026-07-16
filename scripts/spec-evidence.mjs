import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import {
  appendJsonLine,
  assertSlug,
  readChangeFile,
  readChangeJson,
  textRevision,
} from './lib/spec-core.mjs';
import { pathMatches } from './lib/path-pattern.mjs';
import { resolveProjectPath } from './lib/fs-safe.mjs';

function requireValue(args, index, option) {
  const value = args[index + 1];
  if (!value || value.startsWith('--')) throw new Error(`${option} requires a value.`);
  return value;
}

function parseArgs(args) {
  const options = {
    change: null,
    requirement: null,
    test: null,
    artifact: null,
    actor: 'ci:local',
    result: 'pass',
    strength: 'verified',
    kind: 'test-run',
  };
  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index];
    const mapping = new Map([
      ['--change', 'change'],
      ['--requirement', 'requirement'],
      ['--test', 'test'],
      ['--artifact', 'artifact'],
      ['--actor', 'actor'],
      ['--result', 'result'],
      ['--strength', 'strength'],
      ['--kind', 'kind'],
    ]);
    if (!mapping.has(argument)) throw new Error(`Unknown argument: ${argument}`);
    options[mapping.get(argument)] = requireValue(args, index++, argument);
  }
  assertSlug(options.change);
  if (!/^REQ-[A-Z0-9-]+$/.test(options.requirement ?? '')) throw new Error('A valid --requirement ID is required.');
  if (!options.test) throw new Error('--test is required.');
  options.artifact ??= options.test;
  if (!/^(human|team|ci):[A-Za-z0-9._-]+$/.test(options.actor)) throw new Error('Evidence actor is invalid.');
  if (!['pass', 'fail'].includes(options.result)) throw new Error('Evidence result must be pass or fail.');
  if (!['observed', 'verified', 'attested', 'contradicted'].includes(options.strength)) throw new Error('Evidence strength is invalid.');
  return options;
}

export async function recordEvidence(args = process.argv.slice(2)) {
  const options = parseArgs(args);
  const [traceability, requirementsRaw] = await Promise.all([
    readChangeJson(options.change, 'traceability.json'),
    readChangeFile(options.change, 'requirements.md'),
  ]);
  const requirement = traceability.requirements.find((item) => item.id === options.requirement);
  if (!requirement) throw new Error(`Unknown requirement: ${options.requirement}`);
  if (!requirement.test_paths.some((pattern) => pathMatches(pattern, options.test))) {
    throw new Error(`Test ${options.test} is not declared for ${options.requirement}.`);
  }
  const [testPath, artifactPath] = await Promise.all([
    resolveProjectPath(options.test, { mustExist: true }),
    resolveProjectPath(options.artifact, { mustExist: true }),
  ]);
  const artifact = await readFile(artifactPath, 'utf8');
  const now = new Date().toISOString();
  const event = await appendJsonLine(`specs/changes/${options.change}/evidence.jsonl`, {
    id: `evidence-${options.change}-${Date.now()}`,
    type: 'evidence',
    actor: options.actor,
    subject: options.requirement,
    kind: options.kind,
    strength: options.strength,
    result: options.result,
    test: options.test.replaceAll('\\', '/'),
    artifact: options.artifact.replaceAll('\\', '/'),
    artifact_digest: textRevision(artifact),
    spec_revision: textRevision(requirementsRaw),
    observed_at: now,
    recorded_at: now,
  });
  console.log(`Recorded ${options.strength} ${options.result} evidence for ${options.requirement} at sequence ${event.sequence}.`);
  return { event, testPath };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  recordEvidence().catch((error) => {
    console.error(error.message);
    process.exitCode = 30;
  });
}