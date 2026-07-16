import { pathToFileURL } from 'node:url';
import {
  appendJsonLine,
  assertSlug,
  currentState,
  isHumanActor,
  readChangeFile,
  readChangeJson,
  readDecisionLedger,
} from './lib/spec-core.mjs';
import { requiredApprovalScopes, scopeRevision } from './lib/spec-validator.mjs';

const SCOPES = new Set(['requirements', 'design', 'tasks', 'security', 'independent', 'deployment']);

function requireValue(args, index, option) {
  const value = args[index + 1];
  if (!value || value.startsWith('--')) throw new Error(`${option} requires a value.`);
  return value;
}

function parseArgs(args) {
  const options = { change: null, scope: null, actor: null, reason: null };
  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index];
    if (argument === '--change') options.change = requireValue(args, index++, argument);
    else if (argument === '--scope') options.scope = requireValue(args, index++, argument);
    else if (argument === '--actor') options.actor = requireValue(args, index++, argument);
    else if (argument === '--reason') options.reason = requireValue(args, index++, argument);
    else throw new Error(`Unknown argument: ${argument}`);
  }
  assertSlug(options.change);
  if (!SCOPES.has(options.scope)) throw new Error(`Unknown approval scope: ${options.scope}`);
  if (!isHumanActor(options.actor)) throw new Error('Approval actor must be human:<id> or team:<id>.');
  if (!options.reason || options.reason.length < 5) throw new Error('Approval reason must contain at least 5 characters.');
  return options;
}

async function readRawFiles(slug) {
  const [manifest, requirements, design, tasks, traceability, evidence] = await Promise.all([
    readChangeFile(slug, 'manifest.json'),
    readChangeFile(slug, 'requirements.md'),
    readChangeFile(slug, 'design.md'),
    readChangeFile(slug, 'tasks.md'),
    readChangeFile(slug, 'traceability.json'),
    readChangeFile(slug, 'evidence.jsonl'),
  ]);
  return { manifest, requirements, design, tasks, traceability, evidence };
}

export async function approveSpecification(args = process.argv.slice(2)) {
  const options = parseArgs(args);
  const [manifest, decisions, rawFiles] = await Promise.all([
    readChangeJson(options.change, 'manifest.json'),
    readDecisionLedger(options.change),
    readRawFiles(options.change),
  ]);
  const state = currentState(decisions);
  if (options.scope === 'deployment') {
    if (state !== 'verified') throw new Error('Deployment approval may be recorded only in verified state.');
  } else if (state !== 'review_ready') {
    throw new Error(`${options.scope} approval may be recorded only in review_ready state.`);
  }
  if (options.scope === 'independent' && options.actor === manifest.owner) {
    throw new Error('Independent approval must use a different actor from the change owner.');
  }
  const expected = requiredApprovalScopes(manifest, options.scope === 'deployment' ? 'released' : 'approved');
  if (!expected.includes(options.scope) && ['security', 'independent'].includes(options.scope)) {
    throw new Error(`${options.scope} approval is not required for this risk profile.`);
  }
  const event = await appendJsonLine(`specs/changes/${options.change}/decisions.jsonl`, {
    id: `approval-${options.change}-${options.scope}-${Date.now()}`,
    type: 'approval',
    actor: options.actor,
    scope: options.scope,
    decision: 'approved',
    subject_revision: scopeRevision(options.scope, rawFiles),
    reason: options.reason,
    recorded_at: new Date().toISOString(),
  });
  console.log(`Recorded ${options.scope} approval for ${options.change} at sequence ${event.sequence}.`);
  return event;
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  approveSpecification().catch((error) => {
    console.error(error.message);
    process.exitCode = 40;
  });
}