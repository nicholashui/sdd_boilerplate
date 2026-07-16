import {
  AUTHORITY_MODES,
  CHANGE_TYPES,
  CLASSIFICATIONS,
  LIFECYCLE_STATES,
  RIGOR_PROFILES,
  RISK_CLASSES,
  ALLOWED_TRANSITIONS,
  currentState,
  parseJsonLines,
  textRevision,
} from './spec-core.mjs';
import { matchesAny, pathMatches, validatePathPattern } from './path-pattern.mjs';

const REQUIRED_CHANGE_FILES = [
  'manifest.json',
  'requirements.md',
  'design.md',
  'tasks.md',
  'traceability.json',
  'decisions.jsonl',
  'evidence.jsonl',
];
const MANIFEST_REQUIRED = [
  'schema_version',
  'id',
  'slug',
  'title',
  'summary',
  'authority_mode',
  'rigor',
  'risk',
  'change_type',
  'classification',
  'owner',
  'created_at',
];
const MANIFEST_ALLOWED = new Set([...MANIFEST_REQUIRED, 'generation_contracts']);
const APPROVAL_SCOPES = new Set(['requirements', 'design', 'tasks', 'security', 'independent', 'deployment']);
const EVIDENCE_STRENGTHS = new Set(['declared', 'observed', 'verified', 'attested', 'contradicted', 'waived']);
const APPROVAL_REQUIRED_STATES = new Set(['approved', 'implementing', 'evidence_pending', 'verified', 'released']);
const IMPLEMENTATION_PRESENT_STATES = new Set(['evidence_pending', 'verified', 'contradicted', 'released']);
const EVIDENCE_REQUIRED_STATES = new Set(['verified', 'released']);
const PLACEHOLDER_PATTERN = /\{\{[A-Z_]+\}\}|\b(?:TODO|TBD|FIXME|PLACEHOLDER)\b|\[(?:describe|insert|replace)[^\]]*\]/i;
const DIGEST_PATTERN = /^sha256:[a-f0-9]{64}$/;
const ACTOR_PATTERN = /^(human|team|ci):[A-Za-z0-9._-]+$/;
const HUMAN_ACTOR_PATTERN = /^(human|team):[A-Za-z0-9._-]+$/;

function issue(errors, path, message) {
  errors.push(`${path}: ${message}`);
}

function parseJson(content, path, errors) {
  try {
    return JSON.parse(content);
  } catch (error) {
    issue(errors, path, `invalid JSON (${error.message})`);
    return null;
  }
}

function extractIds(content, pattern) {
  return [...content.matchAll(pattern)].map((match) => match[1]);
}

function duplicateValues(values) {
  const seen = new Set();
  const duplicates = new Set();
  for (const value of values) {
    if (seen.has(value)) {
      duplicates.add(value);
    }
    seen.add(value);
  }
  return [...duplicates];
}

function setsEqual(left, right) {
  return left.size === right.size && [...left].every((value) => right.has(value));
}

function validDate(value) {
  return typeof value === 'string' && Number.isFinite(Date.parse(value));
}

function validateManifest(manifest, raw, slug, path, errors) {
  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) {
    issue(errors, path, 'manifest must be an object');
    return;
  }
  for (const field of MANIFEST_REQUIRED) {
    if (!(field in manifest)) {
      issue(errors, path, `missing required field ${field}`);
    }
  }
  for (const field of Object.keys(manifest)) {
    if (!MANIFEST_ALLOWED.has(field)) {
      issue(errors, path, `unsupported field ${field}`);
    }
  }
  if (manifest.schema_version !== '1.0') issue(errors, path, 'schema_version must be 1.0');
  if (manifest.slug !== slug) issue(errors, path, `slug must match directory ${slug}`);
  if (manifest.id !== `chg-${slug}`) issue(errors, path, `id must be chg-${slug}`);
  if (typeof manifest.title !== 'string' || manifest.title.trim().length < 3) issue(errors, path, 'title must contain at least 3 characters');
  if (typeof manifest.summary !== 'string' || manifest.summary.trim().length < 10) issue(errors, path, 'summary must contain at least 10 characters');
  if (!AUTHORITY_MODES.has(manifest.authority_mode)) issue(errors, path, `unknown authority_mode ${manifest.authority_mode}`);
  if (!RIGOR_PROFILES.has(manifest.rigor)) issue(errors, path, `unknown rigor ${manifest.rigor}`);
  if (!RISK_CLASSES.has(manifest.risk)) issue(errors, path, `unknown risk ${manifest.risk}`);
  if (!CHANGE_TYPES.has(manifest.change_type)) issue(errors, path, `unknown change_type ${manifest.change_type}`);
  if (!CLASSIFICATIONS.has(manifest.classification)) issue(errors, path, `unknown classification ${manifest.classification}`);
  if (!HUMAN_ACTOR_PATTERN.test(manifest.owner ?? '')) issue(errors, path, 'owner must be a human:<id> or team:<id> identity');
  if (!validDate(manifest.created_at)) issue(errors, path, 'created_at must be an ISO-compatible date-time');
  if ((manifest.risk === 'high' || manifest.risk === 'critical') && manifest.rigor === 'R1') {
    issue(errors, path, `${manifest.risk} risk changes cannot use R1`);
  }
  if (manifest.rigor === 'R3') {
    if (!Array.isArray(manifest.generation_contracts) || manifest.generation_contracts.length === 0) {
      issue(errors, path, 'R3 requires at least one generation contract');
    } else {
      for (const [index, contract] of manifest.generation_contracts.entries()) {
        if (typeof contract?.source !== 'string' || typeof contract?.command !== 'string'
          || !Array.isArray(contract?.outputs) || contract.outputs.length === 0) {
          issue(errors, path, `generation_contracts[${index}] is incomplete`);
        }
      }
    }
  }
  if (PLACEHOLDER_PATTERN.test(raw)) issue(errors, path, 'unresolved placeholder content is forbidden');
}

function validateMarkdown(rawFiles, traceability, paths, errors) {
  const requirements = rawFiles.requirements;
  const design = rawFiles.design;
  const tasks = rawFiles.tasks;
  for (const [name, content] of Object.entries({ requirements, design, tasks })) {
    if (PLACEHOLDER_PATTERN.test(content)) issue(errors, paths[name], 'unresolved placeholder content is forbidden');
  }

  const requirementIds = extractIds(requirements, /^## Requirement (REQ-[A-Z0-9-]+)\b/gm);
  const designIds = extractIds(design, /^## Design (DES-[A-Z0-9-]+)\b/gm);
  const taskIds = extractIds(tasks, /^- \[[ xX]\] (TSK-[A-Z0-9-]+)\b/gm);
  for (const [label, ids, path] of [
    ['requirement', requirementIds, paths.requirements],
    ['design', designIds, paths.design],
    ['task', taskIds, paths.tasks],
  ]) {
    if (ids.length === 0) issue(errors, path, `at least one ${label} ID is required`);
    for (const duplicate of duplicateValues(ids)) issue(errors, path, `duplicate ${label} ID ${duplicate}`);
  }
  if (!/\b(?:WHEN|IF|WHERE|WHILE)\b[^\n]*\bSHALL\b/i.test(requirements)) {
    issue(errors, paths.requirements, 'at least one EARS acceptance criterion containing SHALL is required');
  }
  if (!/^### Scenario REQ-[A-Z0-9-]+-S\d+\b/m.test(requirements)) {
    issue(errors, paths.requirements, 'at least one requirement scenario is required');
  }
  if (!/^## Constraint CON-[A-Z0-9-]+\b/m.test(requirements)) {
    issue(errors, paths.requirements, 'at least one constraint is required');
  }
  if (!/^## Non-Goals\b/m.test(requirements)) issue(errors, paths.requirements, 'Non-Goals section is required');
  if (!/\*\*Implements:\*\*\s*REQ-[A-Z0-9-]+/m.test(design)) issue(errors, paths.design, 'design must declare implemented requirement IDs');
  if (!/\*\*Implements:\*\*\s*DES-[A-Z0-9-]+/m.test(tasks)) issue(errors, paths.tasks, 'tasks must declare implemented design IDs');
  if (!/\*\*Requirements:\*\*\s*REQ-[A-Z0-9-]+/m.test(tasks)) issue(errors, paths.tasks, 'tasks must declare requirement IDs');

  const traceRequirementIds = new Set(Array.isArray(traceability?.requirements) ? traceability.requirements.map((item) => item.id) : []);
  const traceDesignIds = new Set(Array.isArray(traceability?.designs) ? traceability.designs.map((item) => item.id) : []);
  const traceTaskIds = new Set(Array.isArray(traceability?.tasks) ? traceability.tasks.map((item) => item.id) : []);
  if (!setsEqual(new Set(requirementIds), traceRequirementIds)) issue(errors, paths.traceability, 'requirement IDs differ between requirements.md and traceability.json');
  if (!setsEqual(new Set(designIds), traceDesignIds)) issue(errors, paths.traceability, 'design IDs differ between design.md and traceability.json');
  if (!setsEqual(new Set(taskIds), traceTaskIds)) issue(errors, paths.traceability, 'task IDs differ between tasks.md and traceability.json');
  return { requirementIds, designIds, taskIds };
}

function validatePathList(values, label, path, errors) {
  if (!Array.isArray(values) || values.length === 0) {
    issue(errors, path, `${label} must be a non-empty array`);
    return [];
  }
  const normalized = [];
  for (const value of values) {
    try {
      normalized.push(validatePathPattern(value));
    } catch (error) {
      issue(errors, path, `${label}: ${error.message}`);
    }
  }
  return normalized;
}

function validateTraceability(traceability, manifest, path, errors) {
  if (!traceability || typeof traceability !== 'object' || Array.isArray(traceability)) {
    issue(errors, path, 'traceability must be an object');
    return;
  }
  if (traceability.schema_version !== '1.0') issue(errors, path, 'schema_version must be 1.0');
  if (traceability.change_id !== manifest?.id) issue(errors, path, 'change_id must match manifest id');
  for (const field of ['requirements', 'designs', 'tasks']) {
    if (!Array.isArray(traceability[field]) || traceability[field].length === 0) {
      issue(errors, path, `${field} must be a non-empty array`);
    }
  }
  if (!Array.isArray(traceability.requirements) || !Array.isArray(traceability.designs) || !Array.isArray(traceability.tasks)) return;

  const requirementIds = new Set(traceability.requirements.map((item) => item.id));
  const designIds = new Set(traceability.designs.map((item) => item.id));
  for (const duplicate of duplicateValues(traceability.requirements.map((item) => item.id))) issue(errors, path, `duplicate requirement ${duplicate}`);
  for (const duplicate of duplicateValues(traceability.designs.map((item) => item.id))) issue(errors, path, `duplicate design ${duplicate}`);
  for (const duplicate of duplicateValues(traceability.tasks.map((item) => item.id))) issue(errors, path, `duplicate task ${duplicate}`);

  const requirementTestPaths = new Map();
  for (const [index, requirement] of traceability.requirements.entries()) {
    if (!/^REQ-[A-Z0-9-]+$/.test(requirement?.id ?? '')) issue(errors, path, `requirements[${index}].id is invalid`);
    const testPaths = validatePathList(requirement?.test_paths, `requirements[${index}].test_paths`, path, errors);
    requirementTestPaths.set(requirement?.id, new Set(testPaths));
    if (!Array.isArray(requirement?.required_evidence) || requirement.required_evidence.length === 0) {
      issue(errors, path, `requirements[${index}].required_evidence must be non-empty`);
    }
  }
  for (const [index, design] of traceability.designs.entries()) {
    if (!/^DES-[A-Z0-9-]+$/.test(design?.id ?? '')) issue(errors, path, `designs[${index}].id is invalid`);
    if (!Array.isArray(design?.requirement_ids) || design.requirement_ids.length === 0) {
      issue(errors, path, `designs[${index}].requirement_ids must be non-empty`);
    } else {
      for (const requirementId of design.requirement_ids) {
        if (!requirementIds.has(requirementId)) issue(errors, path, `design ${design.id} references unknown requirement ${requirementId}`);
      }
    }
  }
  for (const [index, task] of traceability.tasks.entries()) {
    if (!/^TSK-[A-Z0-9-]+$/.test(task?.id ?? '')) issue(errors, path, `tasks[${index}].id is invalid`);
    const codePaths = validatePathList(task?.code_paths, `tasks[${index}].code_paths`, path, errors);
    const testPaths = validatePathList(task?.test_paths, `tasks[${index}].test_paths`, path, errors);
    if (!Array.isArray(task?.design_ids) || task.design_ids.length === 0) {
      issue(errors, path, `tasks[${index}].design_ids must be non-empty`);
    } else {
      for (const designId of task.design_ids) {
        if (!designIds.has(designId)) issue(errors, path, `task ${task.id} references unknown design ${designId}`);
      }
    }
    if (!Array.isArray(task?.requirement_ids) || task.requirement_ids.length === 0) {
      issue(errors, path, `tasks[${index}].requirement_ids must be non-empty`);
    } else {
      for (const requirementId of task.requirement_ids) {
        if (!requirementIds.has(requirementId)) {
          issue(errors, path, `task ${task.id} references unknown requirement ${requirementId}`);
          continue;
        }
        const declaredTests = requirementTestPaths.get(requirementId) ?? new Set();
        if (!testPaths.some((testPath) => declaredTests.has(testPath))) {
          issue(errors, path, `task ${task.id} has no test path declared by requirement ${requirementId}`);
        }
      }
    }
    task.code_paths = codePaths;
    task.test_paths = testPaths;
  }
}

function validateEventEnvelope(events, path, allowedTypes, errors) {
  const ids = new Set();
  let previousTime = -Infinity;
  for (let index = 0; index < events.length; index += 1) {
    const event = events[index];
    if (event?.schema_version !== '1.0') issue(errors, path, `event ${index + 1} has invalid schema_version`);
    if (event?.sequence !== index + 1) issue(errors, path, `event ${index + 1} must have sequence ${index + 1}`);
    if (typeof event?.id !== 'string' || event.id.length < 3) issue(errors, path, `event ${index + 1} has invalid id`);
    if (ids.has(event?.id)) issue(errors, path, `duplicate event id ${event.id}`);
    ids.add(event?.id);
    if (!allowedTypes.has(event?.type)) issue(errors, path, `event ${event?.id ?? index + 1} has unsupported type ${event?.type}`);
    if (!ACTOR_PATTERN.test(event?.actor ?? '')) issue(errors, path, `event ${event?.id ?? index + 1} has invalid actor`);
    if (!validDate(event?.recorded_at)) {
      issue(errors, path, `event ${event?.id ?? index + 1} has invalid recorded_at`);
    } else {
      const time = Date.parse(event.recorded_at);
      if (time < previousTime) issue(errors, path, `event ${event.id} is out of chronological order`);
      previousTime = time;
    }
  }
}

export function scopeRevision(scope, rawFiles) {
  if (scope === 'requirements') return textRevision(rawFiles.requirements);
  if (scope === 'design') return textRevision(rawFiles.design);
  if (scope === 'tasks') {
    const approvedPlan = rawFiles.tasks.replace(/^- \[[ xX]\] (TSK-[A-Z0-9-]+)\b/gm, '- [ ] $1');
    return textRevision(approvedPlan, rawFiles.traceability);
  }
  if (scope === 'security' || scope === 'independent') {
    return textRevision(rawFiles.manifest, rawFiles.requirements, rawFiles.design, rawFiles.traceability);
  }
  if (scope === 'deployment') return textRevision(rawFiles.manifest, rawFiles.traceability, rawFiles.evidence);
  return null;
}

export function requiredApprovalScopes(manifest, state) {
  if (!APPROVAL_REQUIRED_STATES.has(state)) return [];
  const scopes = manifest.rigor === 'R1' ? ['requirements', 'tasks'] : ['requirements', 'design', 'tasks'];
  if (manifest.risk === 'high' || manifest.risk === 'critical') scopes.push('security');
  if (manifest.risk === 'critical') scopes.push('independent');
  if (state === 'released') scopes.push('deployment');
  return scopes;
}

function validateDecisions(decisions, manifest, rawFiles, path, errors) {
  validateEventEnvelope(decisions, path, new Set(['transition', 'approval', 'waiver']), errors);
  const transitions = decisions.filter((event) => event.type === 'transition');
  if (transitions.length === 0) {
    issue(errors, path, 'at least one transition event is required');
    return { state: null, approvals: new Map() };
  }
  let state = null;
  const approvals = new Map();
  for (const event of decisions) {
    if (event.type === 'approval') {
      if (!APPROVAL_SCOPES.has(event.scope)) issue(errors, path, `approval ${event.id} has invalid scope ${event.scope}`);
      if (!HUMAN_ACTOR_PATTERN.test(event.actor ?? '')) issue(errors, path, `approval ${event.id} must use a human or team actor`);
      if (event.decision !== 'approved') issue(errors, path, `approval ${event.id} must record decision approved`);
      if (!DIGEST_PATTERN.test(event.subject_revision ?? '')) issue(errors, path, `approval ${event.id} has invalid subject_revision`);
      approvals.set(event.scope, event);
    } else if (event.type === 'waiver') {
      for (const field of ['policy', 'subject', 'reason', 'risk_reference', 'starts_at', 'expires_at']) {
        if (typeof event[field] !== 'string' || !event[field]) issue(errors, path, `waiver ${event.id} is missing ${field}`);
      }
      if (!HUMAN_ACTOR_PATTERN.test(event.actor ?? '')) issue(errors, path, `waiver ${event.id} must use a human or team actor`);
      if (!Array.isArray(event.compensating_controls) || event.compensating_controls.length === 0) {
        issue(errors, path, `waiver ${event.id} requires compensating_controls`);
      }
      if (validDate(event.expires_at) && Date.parse(event.expires_at) <= Date.now()) issue(errors, path, `waiver ${event.id} is expired`);
    } else if (event.type === 'transition') {
      if (event.previous_state !== state) issue(errors, path, `transition ${event.id} expected previous_state ${state}`);
      if (!LIFECYCLE_STATES.has(event.next_state)) issue(errors, path, `transition ${event.id} has unknown next_state ${event.next_state}`);
      if (state === null) {
        if (event.next_state !== 'proposed') issue(errors, path, 'first transition must enter proposed');
      } else if (!ALLOWED_TRANSITIONS.get(state)?.has(event.next_state)) {
        issue(errors, path, `transition ${event.id} is not allowed from ${state} to ${event.next_state}`);
      }
      if (!DIGEST_PATTERN.test(event.object_revision ?? '')) issue(errors, path, `transition ${event.id} has invalid object_revision`);
      if (event.policy_result !== 'pass') issue(errors, path, `transition ${event.id} must record policy_result pass`);
      state = event.next_state;
    }
  }

  const lastTransition = transitions.at(-1);
  const manifestRevision = textRevision(rawFiles.manifest);
  if (lastTransition.object_revision !== manifestRevision) {
    issue(errors, path, 'manifest revision drifted after the latest transition');
  }
  const requiredScopes = new Set(requiredApprovalScopes(manifest, state));
  for (const scope of requiredScopes) {
    const approval = approvals.get(scope);
    if (!approval) {
      issue(errors, path, `current state ${state} requires ${scope} approval`);
    }
  }
  for (const [scope, approval] of approvals) {
    const currentRevision = scopeRevision(scope, rawFiles);
    if (approval.subject_revision !== currentRevision) issue(errors, path, `${scope} approval is stale`);
    if (scope === 'independent' && approval.actor === manifest.owner) issue(errors, path, 'critical-risk independent approval must use a different actor from the owner');
  }
  return { state, approvals };
}

async function validateEvidence(evidence, traceability, rawFiles, state, snapshot, path, errors) {
  validateEventEnvelope(evidence, path, new Set(['evidence']), errors);
  const requirements = new Map((traceability.requirements ?? []).map((item) => [item.id, item]));
  const latestByRequirement = new Map();
  for (const event of evidence) {
    if (!requirements.has(event.subject)) issue(errors, path, `evidence ${event.id} references unknown requirement ${event.subject}`);
    if (typeof event.kind !== 'string' || !event.kind) issue(errors, path, `evidence ${event.id} is missing kind`);
    if (!EVIDENCE_STRENGTHS.has(event.strength)) issue(errors, path, `evidence ${event.id} has invalid strength ${event.strength}`);
    if (!['pass', 'fail'].includes(event.result)) issue(errors, path, `evidence ${event.id} has invalid result ${event.result}`);
    if (!validDate(event.observed_at)) issue(errors, path, `evidence ${event.id} has invalid observed_at`);
    if (!DIGEST_PATTERN.test(event.artifact_digest ?? '')) issue(errors, path, `evidence ${event.id} has invalid artifact_digest`);
    if (!DIGEST_PATTERN.test(event.spec_revision ?? '')) issue(errors, path, `evidence ${event.id} has invalid spec_revision`);
    if (typeof event.artifact !== 'string' || !event.artifact) {
      issue(errors, path, `evidence ${event.id} is missing artifact`);
    } else if (!await snapshot.hasFile(event.artifact)) {
      issue(errors, path, `evidence ${event.id} artifact file does not exist in the validated snapshot`);
    }
    if (typeof event.test !== 'string' || !event.test) {
      issue(errors, path, `evidence ${event.id} is missing test`);
    } else {
      let declared = false;
      for (const pattern of requirements.get(event.subject)?.test_paths ?? []) {
        try {
          if (pathMatches(pattern, event.test)) declared = true;
        } catch {
          // Invalid patterns are already reported by trace validation.
        }
      }
      if (!declared) issue(errors, path, `evidence ${event.id} test is not declared for ${event.subject}`);
      if (!await snapshot.hasFile(event.test)) issue(errors, path, `evidence ${event.id} test file does not exist in the validated snapshot`);
    }
    latestByRequirement.set(event.subject, event);
  }

  if (EVIDENCE_REQUIRED_STATES.has(state)) {
    const requirementRevision = textRevision(rawFiles.requirements);
    for (const requirementId of requirements.keys()) {
      const event = latestByRequirement.get(requirementId);
      if (!event) {
        issue(errors, path, `state ${state} requires evidence for ${requirementId}`);
      } else {
        if (event.result !== 'pass') issue(errors, path, `latest evidence for ${requirementId} does not pass`);
        if (!['verified', 'attested'].includes(event.strength)) issue(errors, path, `latest evidence for ${requirementId} is not verified or attested`);
        if (event.spec_revision !== requirementRevision) issue(errors, path, `latest evidence for ${requirementId} is stale`);
        if (await snapshot.hasFile(event.artifact)) {
          const artifactContent = await snapshot.readText(event.artifact);
          if (event.artifact_digest !== textRevision(artifactContent)) {
            issue(errors, path, `latest evidence artifact for ${requirementId} is stale`);
          }
        }
      }
    }
  }
}

async function validateDeclaredPaths(traceability, state, snapshot, path, errors) {
  if (!IMPLEMENTATION_PRESENT_STATES.has(state)) return;
  const files = await snapshot.listFiles();
  for (const task of traceability.tasks ?? []) {
    for (const pattern of task.code_paths ?? []) {
      try {
        if (!files.some((file) => pathMatches(pattern, file))) issue(errors, path, `task ${task.id} code path has no implementation file: ${pattern}`);
      } catch {
        // Invalid patterns are already reported by trace validation.
      }
    }
    for (const pattern of task.test_paths ?? []) {
      try {
        if (!files.some((file) => pathMatches(pattern, file))) issue(errors, path, `task ${task.id} test path has no test file: ${pattern}`);
      } catch {
        // Invalid patterns are already reported by trace validation.
      }
    }
  }
}

async function readRequiredPackageFiles(snapshot, slug, errors) {
  const base = `specs/changes/${slug}`;
  const files = {};
  for (const file of REQUIRED_CHANGE_FILES) {
    const projectPath = `${base}/${file}`;
    try {
      files[file] = await snapshot.readText(projectPath);
    } catch (error) {
      issue(errors, projectPath, 'required file is missing or unreadable');
    }
  }
  return files;
}

export async function validateChangePackage(snapshot, slug) {
  const errors = [];
  const warnings = [];
  const base = `specs/changes/${slug}`;
  const files = await readRequiredPackageFiles(snapshot, slug, errors);
  if (errors.length > 0) return { slug, state: null, errors, warnings };
  const paths = {
    manifest: `${base}/manifest.json`,
    requirements: `${base}/requirements.md`,
    design: `${base}/design.md`,
    tasks: `${base}/tasks.md`,
    traceability: `${base}/traceability.json`,
    decisions: `${base}/decisions.jsonl`,
    evidence: `${base}/evidence.jsonl`,
  };
  const rawFiles = {
    manifest: files['manifest.json'],
    requirements: files['requirements.md'],
    design: files['design.md'],
    tasks: files['tasks.md'],
    traceability: files['traceability.json'],
    decisions: files['decisions.jsonl'],
    evidence: files['evidence.jsonl'],
  };
  const manifest = parseJson(rawFiles.manifest, paths.manifest, errors);
  const traceability = parseJson(rawFiles.traceability, paths.traceability, errors);
  let decisions = [];
  let evidence = [];
  try {
    decisions = parseJsonLines(rawFiles.decisions, paths.decisions);
  } catch (error) {
    issue(errors, paths.decisions, error.message);
  }
  try {
    evidence = parseJsonLines(rawFiles.evidence, paths.evidence);
  } catch (error) {
    issue(errors, paths.evidence, error.message);
  }

  validateManifest(manifest, rawFiles.manifest, slug, paths.manifest, errors);
  validateTraceability(traceability, manifest, paths.traceability, errors);
  const ids = validateMarkdown(rawFiles, traceability, paths, errors);
  const decisionResult = manifest
    ? validateDecisions(decisions, manifest, rawFiles, paths.decisions, errors)
    : { state: currentState(decisions), approvals: new Map() };
  if (IMPLEMENTATION_PRESENT_STATES.has(decisionResult.state)) {
    for (const taskId of ids.taskIds ?? []) {
      const completedPattern = new RegExp(`^- \\[x\\] ${taskId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'mi');
      if (!completedPattern.test(rawFiles.tasks)) issue(errors, paths.tasks, `task ${taskId} must be completed before state ${decisionResult.state}`);
    }
  }
  if (traceability) {
    await validateDeclaredPaths(traceability, decisionResult.state, snapshot, paths.traceability, errors);
    await validateEvidence(evidence, traceability, rawFiles, decisionResult.state, snapshot, paths.evidence, errors);
  }
  return {
    slug,
    state: decisionResult.state,
    manifest,
    traceability,
    decisions,
    evidence,
    ids,
    approvalScopes: [...decisionResult.approvals.keys()],
    errors,
    warnings,
  };
}

export async function loadEnforcementConfig(snapshot, errors = []) {
  const path = '.unispec/config.json';
  let config;
  try {
    config = JSON.parse(await snapshot.readText(path));
  } catch (error) {
    issue(errors, path, `invalid or missing configuration (${error.message})`);
    return null;
  }
  if (config.schema_version !== '1.0') issue(errors, path, 'schema_version must be 1.0');
  if (config.enforcement !== 'mandatory') issue(errors, path, 'enforcement must be mandatory');
  for (const field of ['governed_paths', 'excluded_paths', 'precommit_states', 'ci_states', 'deployment_states']) {
    if (!Array.isArray(config[field]) || config[field].length === 0) issue(errors, path, `${field} must be a non-empty array`);
  }
  return config;
}

export async function validateSpecificationRepository(snapshot) {
  const files = await snapshot.listFiles();
  const packageSlugs = new Set();
  for (const file of files) {
    const match = /^specs\/changes\/([^/]+)\//.exec(file);
    if (match) packageSlugs.add(match[1]);
  }
  const errors = [];
  const warnings = [];
  const config = await loadEnforcementConfig(snapshot, errors);
  const packages = [];
  for (const slug of [...packageSlugs].sort()) {
    const result = await validateChangePackage(snapshot, slug);
    packages.push(result);
    errors.push(...result.errors);
    warnings.push(...result.warnings);
  }
  if (packages.length === 0) warnings.push('No specification change packages exist.');
  return { valid: errors.length === 0, errors, warnings, packages, config };
}

export function isGovernedPath(config, repositoryPath) {
  if (matchesAny(config.excluded_paths ?? [], repositoryPath)) return false;
  return matchesAny(config.governed_paths ?? [], repositoryPath);
}