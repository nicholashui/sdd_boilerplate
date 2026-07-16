import { pathToFileURL } from 'node:url';
import {
  ALLOWED_TRANSITIONS,
  assertSlug,
  currentState,
  isHumanActor,
  nextSequence,
  readChangeFile,
  readChangeJson,
  readDecisionLedger,
  serializeJsonLines,
  textRevision,
  writeChangeText,
} from './lib/spec-core.mjs';
import { createWorkingTreeSnapshot } from './lib/spec-snapshot.mjs';
import { validateChangePackage } from './lib/spec-validator.mjs';

function requireValue(args, index, option) {
  const value = args[index + 1];
  if (!value || value.startsWith('--')) throw new Error(`${option} requires a value.`);
  return value;
}

function parseArgs(args) {
  const options = { change: null, to: null, actor: null, reason: null };
  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index];
    if (argument === '--change') options.change = requireValue(args, index++, argument);
    else if (argument === '--to') options.to = requireValue(args, index++, argument);
    else if (argument === '--actor') options.actor = requireValue(args, index++, argument);
    else if (argument === '--reason') options.reason = requireValue(args, index++, argument);
    else throw new Error(`Unknown argument: ${argument}`);
  }
  assertSlug(options.change);
  if (!isHumanActor(options.actor) && !/^ci:[A-Za-z0-9._-]+$/.test(options.actor ?? '')) {
    throw new Error('Transition actor must be human:<id>, team:<id>, or ci:<id>.');
  }
  if (!options.reason || options.reason.length < 5) throw new Error('Transition reason must contain at least 5 characters.');
  return options;
}

function overlaySnapshot(base, projectPath, content) {
  return {
    kind: `${base.kind}-overlay`,
    listFiles: () => base.listFiles(),
    hasFile: (path) => base.hasFile(path),
    readText: (path) => path === projectPath ? Promise.resolve(content) : base.readText(path),
  };
}

export async function transitionSpecification(args = process.argv.slice(2)) {
  const options = parseArgs(args);
  const [manifestRaw, manifest, decisions] = await Promise.all([
    readChangeFile(options.change, 'manifest.json'),
    readChangeJson(options.change, 'manifest.json'),
    readDecisionLedger(options.change),
  ]);
  const state = currentState(decisions);
  if (!ALLOWED_TRANSITIONS.get(state)?.has(options.to)) {
    throw new Error(`Transition is not allowed from ${state} to ${options.to}.`);
  }
  const event = {
    schema_version: '1.0',
    sequence: nextSequence(decisions),
    id: `transition-${options.change}-${options.to}-${Date.now()}`,
    type: 'transition',
    actor: options.actor,
    previous_state: state,
    next_state: options.to,
    object_revision: textRevision(manifestRaw),
    policy_result: 'pass',
    required_evidence: options.to === 'evidence_pending' ? ['test-run'] : [],
    reason: options.reason,
    recorded_at: new Date().toISOString(),
  };
  const ledgerPath = `specs/changes/${options.change}/decisions.jsonl`;
  const candidateLedger = serializeJsonLines([...decisions, event]);
  const candidateSnapshot = overlaySnapshot(createWorkingTreeSnapshot(), ledgerPath, candidateLedger);
  const validation = await validateChangePackage(candidateSnapshot, manifest.slug);
  if (validation.errors.length > 0) {
    throw new Error(`Transition preflight failed:\n- ${validation.errors.join('\n- ')}`);
  }
  await writeChangeText(options.change, 'decisions.jsonl', candidateLedger);
  console.log(`Transitioned ${options.change}: ${state} -> ${options.to}.`);
  return event;
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  transitionSpecification().catch((error) => {
    console.error(error.message);
    process.exitCode = 40;
  });
}