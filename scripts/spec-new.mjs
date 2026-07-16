import { access, readdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import {
  CHANGE_TYPES,
  CLASSIFICATIONS,
  RIGOR_PROFILES,
  RISK_CLASSES,
  assertSlug,
  changeDirectory,
  defaultOwner,
  ensureChangeDirectory,
  idToken,
  isHumanActor,
  renderJsonTemplate,
  renderTextTemplate,
  serializeJsonLines,
  textRevision,
  writeChangeJson,
  writeChangeText,
} from './lib/spec-core.mjs';
import { resolveProjectPath } from './lib/fs-safe.mjs';

function titleFromSlug(slug) {
  return slug.split('-').map((part) => `${part[0].toUpperCase()}${part.slice(1)}`).join(' ');
}

function requireValue(args, index, option) {
  const value = args[index + 1];
  if (!value || value.startsWith('--')) {
    throw new Error(`${option} requires a value.`);
  }
  return value;
}

export function parseSpecNewArgs(args) {
  const options = {
    slug: null,
    title: null,
    summary: null,
    rigor: 'R2',
    risk: 'medium',
    changeType: 'feature',
    classification: 'internal',
    owner: defaultOwner(),
    codePaths: [],
    testPaths: [],
  };
  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index];
    const valueOptions = new Map([
      ['--name', 'slug'],
      ['--title', 'title'],
      ['--description', 'summary'],
      ['--rigor', 'rigor'],
      ['--risk', 'risk'],
      ['--type', 'changeType'],
      ['--classification', 'classification'],
      ['--owner', 'owner'],
    ]);
    if (valueOptions.has(argument)) {
      options[valueOptions.get(argument)] = requireValue(args, index, argument);
      index += 1;
    } else if (argument === '--code-path') {
      options.codePaths.push(requireValue(args, index, argument).replaceAll('\\', '/'));
      index += 1;
    } else if (argument === '--test-path') {
      options.testPaths.push(requireValue(args, index, argument).replaceAll('\\', '/'));
      index += 1;
    } else {
      throw new Error(`Unknown argument: ${argument}`);
    }
  }

  assertSlug(options.slug);
  options.title = options.title ?? titleFromSlug(options.slug);
  options.summary = options.summary ?? `Implement ${options.title} through the validated specification-driven workflow`;
  if (options.summary.length < 10) {
    throw new Error('Description must contain at least 10 characters.');
  }
  if (!RIGOR_PROFILES.has(options.rigor)) {
    throw new Error(`Unknown rigor profile: ${options.rigor}`);
  }
  if (!RISK_CLASSES.has(options.risk)) {
    throw new Error(`Unknown risk class: ${options.risk}`);
  }
  if (!CHANGE_TYPES.has(options.changeType)) {
    throw new Error(`Unknown change type: ${options.changeType}`);
  }
  if (!CLASSIFICATIONS.has(options.classification)) {
    throw new Error(`Unknown classification: ${options.classification}`);
  }
  if (!isHumanActor(options.owner)) {
    throw new Error('Owner must be a human:<id> or team:<id> identity.');
  }
  if ((options.risk === 'high' || options.risk === 'critical') && options.rigor === 'R1') {
    throw new Error(`${options.risk} risk changes cannot use R1.`);
  }
  options.codePaths = options.codePaths.length > 0 ? options.codePaths : [`src/${options.slug}/**`];
  options.testPaths = options.testPaths.length > 0 ? options.testPaths : [`tests/${options.slug}.test.*`];
  return options;
}

async function assertNewDirectory(slug) {
  const projectPath = changeDirectory(slug);
  try {
    const target = await resolveProjectPath(projectPath, { mustExist: true });
    const entries = await readdir(target);
    if (entries.length > 0) {
      throw new Error(`Change package already exists: ${projectPath}`);
    }
  } catch (error) {
    if (error.code !== 'ENOENT' && !error.message.includes('no such file')) {
      throw error;
    }
  }
}

export async function createSpecification(args = process.argv.slice(2)) {
  const options = parseSpecNewArgs(args);
  await assertNewDirectory(options.slug);
  await ensureChangeDirectory(options.slug);

  const token = idToken(options.slug);
  const createdAt = new Date().toISOString();
  const variables = {
    SLUG: options.slug,
    TITLE: options.title,
    SUMMARY: options.summary,
    SUMMARY_LOWER: `${options.summary[0].toLowerCase()}${options.summary.slice(1)}`.replace(/[.!?]+$/, ''),
    RIGOR: options.rigor,
    RISK: options.risk,
    CHANGE_TYPE: options.changeType,
    CLASSIFICATION: options.classification,
    OWNER: options.owner,
    CREATED_AT: createdAt,
    REQUIREMENT_ID: `REQ-${token}-001`,
    CONSTRAINT_ID: `CON-${token}-001`,
    DESIGN_ID: `DES-${token}-001`,
    TASK_ID: `TSK-${token}-001`,
    CODE_PATH: options.codePaths[0],
    TEST_PATH: options.testPaths[0],
  };

  const [manifest, requirements, design, tasks, traceability] = await Promise.all([
    renderJsonTemplate('change-manifest.template.json', variables),
    renderTextTemplate('requirements.template.md', variables),
    renderTextTemplate('design.template.md', variables),
    renderTextTemplate('tasks.template.md', variables),
    renderJsonTemplate('traceability.template.json', variables),
  ]);
  traceability.requirements[0].test_paths = options.testPaths;
  traceability.tasks[0].code_paths = options.codePaths;
  traceability.tasks[0].test_paths = options.testPaths;
  if (options.rigor === 'R3') {
    manifest.generation_contracts = [{
      source: 'requirements.md',
      command: 'npm test',
      outputs: options.codePaths,
    }];
  }

  const manifestContent = `${JSON.stringify(manifest, null, 2)}\n`;
  const initialDecision = {
    schema_version: '1.0',
    sequence: 1,
    id: `evt-${options.slug}-0001`,
    type: 'transition',
    actor: options.owner,
    previous_state: null,
    next_state: 'proposed',
    object_revision: textRevision(manifestContent),
    policy_result: 'pass',
    required_evidence: [],
    reason: 'Change package initialized from mandatory SDD templates.',
    recorded_at: createdAt,
  };

  await Promise.all([
    writeChangeJson(options.slug, 'manifest.json', manifest),
    writeChangeText(options.slug, 'requirements.md', requirements),
    writeChangeText(options.slug, 'design.md', design),
    writeChangeText(options.slug, 'tasks.md', tasks),
    writeChangeJson(options.slug, 'traceability.json', traceability),
    writeChangeText(options.slug, 'decisions.jsonl', serializeJsonLines([initialDecision])),
    writeChangeText(options.slug, 'evidence.jsonl', ''),
  ]);

  console.log(`Created specification package: ${changeDirectory(options.slug)}`);
  console.log('State: proposed');
  console.log('Next: review the generated requirements, design, tasks, and traceability before recording approvals.');
  return { options, manifest, traceability };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  createSpecification().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}