import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import {
  ensureDirectory,
  PROJECT_ROOT,
  resolveProjectPath,
  writeJsonAtomic,
  writeTextAtomic,
} from './fs-safe.mjs';

export const AUTHORITY_MODES = new Set(['native-authoritative', 'unispec-authoritative', 'external-authoritative', 'snapshot']);
export const RIGOR_PROFILES = new Set(['R1', 'R2', 'R3']);
export const RISK_CLASSES = new Set(['low', 'medium', 'high', 'critical']);
export const CHANGE_TYPES = new Set([
  'feature',
  'module',
  'bugfix',
  'migration',
  'refactor',
  'security-remediation',
  'operational-change',
  'experiment',
  'deprecation',
  'incident-follow-up',
  'documentation-only',
  'code-change',
]);
export const CLASSIFICATIONS = new Set(['public', 'internal', 'confidential', 'restricted', 'secret-containing', 'regulated']);
export const LIFECYCLE_STATES = new Set([
  'proposed',
  'clarifying',
  'review_ready',
  'approved',
  'implementing',
  'evidence_pending',
  'verified',
  'contradicted',
  'released',
  'archived',
  'rejected',
]);
export const ALLOWED_TRANSITIONS = new Map([
  ['proposed', new Set(['clarifying', 'rejected'])],
  ['clarifying', new Set(['review_ready', 'rejected'])],
  ['review_ready', new Set(['approved', 'clarifying', 'rejected'])],
  ['approved', new Set(['implementing', 'clarifying'])],
  ['implementing', new Set(['evidence_pending', 'clarifying'])],
  ['evidence_pending', new Set(['verified', 'contradicted', 'implementing'])],
  ['verified', new Set(['released', 'contradicted', 'implementing'])],
  ['contradicted', new Set(['implementing', 'rejected'])],
  ['released', new Set(['archived', 'implementing'])],
  ['rejected', new Set(['clarifying', 'archived'])],
  ['archived', new Set([])],
]);

export function sha256(content) {
  return `sha256:${createHash('sha256').update(content).digest('hex')}`;
}

export function canonicalText(content) {
  return String(content).replace(/\r\n?/g, '\n');
}

export function textRevision(...parts) {
  return sha256(parts.map(canonicalText).join('\0'));
}

export function assertSlug(slug) {
  if (typeof slug !== 'string' || !/^[a-z0-9][a-z0-9-]*$/.test(slug)) {
    throw new Error('Change name must be kebab-case with lowercase letters and numbers.');
  }
  return slug;
}

export function idToken(slug) {
  return assertSlug(slug).toUpperCase();
}

export function changeDirectory(slug) {
  return `specs/changes/${assertSlug(slug)}`;
}

export function changeFile(slug, file) {
  return `${changeDirectory(slug)}/${file}`;
}

export function parseJsonLines(content, label) {
  const events = [];
  const lines = content.split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index].trim();
    if (!line) {
      continue;
    }
    try {
      events.push(JSON.parse(line));
    } catch (error) {
      throw new Error(`${label}:${index + 1}: invalid JSON (${error.message})`);
    }
  }
  return events;
}

export function serializeJsonLines(events) {
  return events.length > 0 ? `${events.map((event) => JSON.stringify(event)).join('\n')}\n` : '';
}

export function currentState(decisions) {
  const transitions = decisions.filter((event) => event.type === 'transition');
  return transitions.at(-1)?.next_state ?? null;
}

export function nextSequence(events) {
  return events.length === 0 ? 1 : Math.max(...events.map((event) => event.sequence ?? 0)) + 1;
}

export async function readProjectText(projectPath) {
  const target = await resolveProjectPath(projectPath, { mustExist: true });
  return readFile(target, 'utf8');
}

export async function readChangeFile(slug, file) {
  return readProjectText(changeFile(slug, file));
}

export async function readChangeJson(slug, file) {
  const content = await readChangeFile(slug, file);
  try {
    return JSON.parse(content);
  } catch (error) {
    throw new Error(`${changeFile(slug, file)}: invalid JSON (${error.message})`);
  }
}

export async function readDecisionLedger(slug) {
  return parseJsonLines(await readChangeFile(slug, 'decisions.jsonl'), changeFile(slug, 'decisions.jsonl'));
}

export async function readEvidenceLedger(slug) {
  return parseJsonLines(await readChangeFile(slug, 'evidence.jsonl'), changeFile(slug, 'evidence.jsonl'));
}

export async function appendJsonLine(projectPath, event) {
  let existing = '';
  try {
    existing = await readProjectText(projectPath);
  } catch (error) {
    if (!error.message.includes('ENOENT') && !error.message.includes('no such file')) {
      throw error;
    }
  }
  const events = parseJsonLines(existing, projectPath);
  const nextEvent = {
    schema_version: '1.0',
    sequence: nextSequence(events),
    ...event,
  };
  await writeTextAtomic(projectPath, serializeJsonLines([...events, nextEvent]));
  return nextEvent;
}

async function loadTemplate(file) {
  return readProjectText(`specs/templates/${file}`);
}

function replaceTemplateString(value, variables) {
  return value.replace(/\{\{([A-Z_]+)\}\}/g, (match, name) => {
    if (!(name in variables)) {
      throw new Error(`Template variable is not defined: ${name}`);
    }
    return variables[name];
  });
}

function replaceStructured(value, variables) {
  if (typeof value === 'string') {
    return replaceTemplateString(value, variables);
  }
  if (Array.isArray(value)) {
    return value.map((item) => replaceStructured(item, variables));
  }
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, replaceStructured(item, variables)]));
  }
  return value;
}

export async function renderTextTemplate(file, variables) {
  const output = replaceTemplateString(await loadTemplate(file), variables);
  if (/\{\{[A-Z_]+\}\}/.test(output)) {
    throw new Error(`Unresolved template variable in ${file}.`);
  }
  return output;
}

export async function renderJsonTemplate(file, variables) {
  const template = JSON.parse(await loadTemplate(file));
  return replaceStructured(template, variables);
}

export async function writeChangeJson(slug, file, value) {
  return writeJsonAtomic(changeFile(slug, file), value);
}

export async function writeChangeText(slug, file, value) {
  return writeTextAtomic(changeFile(slug, file), value);
}

export async function ensureChangeDirectory(slug) {
  return ensureDirectory(changeDirectory(slug));
}

export function isHumanActor(actor) {
  return typeof actor === 'string' && /^(human|team):[A-Za-z0-9._-]+$/.test(actor);
}

export function defaultOwner() {
  const raw = process.env.GIT_AUTHOR_NAME || process.env.USERNAME || process.env.USER || 'owner';
  const normalized = raw.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'owner';
  return `human:${normalized}`;
}

export const SPEC_CORE_ROOT = dirname(fileURLToPath(import.meta.url));
export { PROJECT_ROOT };
