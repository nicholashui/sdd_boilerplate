import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { readJson, resolveProjectPath, writeTextAtomic } from './lib/fs-safe.mjs';
import { loadSourceManifest } from './lib/manifest.mjs';

const REMOTE_COMMAND_PATTERN = /(curl|wget)\b[^\n|]*\|\s*(ba)?sh\b|\birm\b[^\n|]*\|\s*iex\b/i;
const CREDENTIAL_PATTERN = /\b(token|api[_-]?key|client[_-]?secret|credentials?)\b/i;
const GLOBAL_CONFIG_PATTERN = /(~\/|\$HOME\/|%USERPROFILE%|AppData[\\/]).*(claude|cursor|codex|gemini|opencode)/i;
const BROAD_ACCESS_PATTERN = /(--allow-(read|write)|filesystem).*(\/|[A-Za-z]:\\|\*\*)/i;

function printable(value, fallback = 'none') {
  if (Array.isArray(value)) {
    return value.length > 0 ? value.join(', ') : fallback;
  }
  return value || fallback;
}

async function inspectPackageScripts(source) {
  const target = await resolveProjectPath(source.target);
  const packagePath = `${target}/package.json`;
  try {
    const content = await readFile(packagePath, 'utf8');
    const packageJson = JSON.parse(content);
    const scripts = packageJson.scripts ?? {};
    const findings = [];
    for (const [name, command] of Object.entries(scripts)) {
      if (/^(pre|post)install$/i.test(name)) {
        findings.push(`package script ${name} requires manual review`);
      }
      if (REMOTE_COMMAND_PATTERN.test(String(command))) {
        findings.push(`package script ${name} invokes a remote shell command`);
      }
    }
    return findings;
  } catch (error) {
    if (error.code === 'ENOENT') {
      return [];
    }
    return [`package.json inspection failed: ${error.message}`];
  }
}

async function buildSecurityNotes(source, lockEntry) {
  const notes = [];
  if (!lockEntry) {
    notes.push('source is not present in the lock file');
  }
  if (!lockEntry?.license_files?.length) {
    notes.push('no root license file was detected');
  }
  if (source.priority === 'archived' || !source.enabled) {
    notes.push('source is archived or disabled');
  }
  if (source.quarantine) {
    notes.push('source is quarantined by manifest policy');
  }
  if (source.import_policy !== 'curated-only') {
    notes.push(`import policy is ${source.import_policy}`);
  }

  if (lockEntry) {
    notes.push(...await inspectPackageScripts(source));
    const text = JSON.stringify(lockEntry);
    if (CREDENTIAL_PATTERN.test(text)) {
      notes.push('metadata references credentials and requires manual review');
    }
    if (GLOBAL_CONFIG_PATTERN.test(text)) {
      notes.push('metadata may reference global agent configuration');
    }
    if (BROAD_ACCESS_PATTERN.test(text)) {
      notes.push('metadata may request broad filesystem access');
    }
  }

  if (notes.length === 0) {
    return 'Automatic import remains disabled pending curated human review.';
  }
  return `UNSAFE FOR AUTOMATIC IMPORT: ${notes.join('; ')}.`;
}

export async function generateSourceAudit() {
  const [manifest, lock] = await Promise.all([
    loadSourceManifest(),
    readJson('sources/source-lock.json'),
  ]);
  const lockById = new Map((lock.sources ?? []).map((entry) => [entry.id, entry]));
  const failureById = new Map((lock.failures ?? []).map((entry) => [entry.id, entry]));
  const sections = ['# Source Audit', '', `Generated: ${new Date().toISOString()}`, '', 'Downloaded sources remain untrusted and are never imported automatically.', ''];

  for (const source of manifest.sources) {
    const lockEntry = lockById.get(source.id);
    const failure = failureById.get(source.id);
    const status = failure ? `failed: ${failure.error}` : lockEntry?.status ?? (source.enabled ? 'not-downloaded' : 'disabled');
    const securityNotes = await buildSecurityNotes(source, lockEntry);
    const selected = source.id === 'andrej-karpathy-skills' && lockEntry?.license_files?.length
      ? 'candidate rule files only; human approval and checksums still required'
      : 'none yet';

    sections.push(
      `## ${source.id}`,
      '',
      `- Name: ${source.name}`,
      `- URL: ${source.url}`,
      `- Target: ${source.target}`,
      `- Status: ${status}`,
      `- Commit: ${printable(lockEntry?.commit)}`,
      `- Branch: ${printable(lockEntry?.branch)}`,
      `- License files: ${printable(lockEntry?.license_files)}`,
      `- Package files: ${printable(lockEntry?.package_files)}`,
      `- Priority: ${source.priority}`,
      `- Tier: ${source.tier}`,
      `- Quarantine: ${source.quarantine}`,
      `- Import policy: ${source.import_policy}`,
      `- Purpose: ${source.purpose}`,
      `- Selected components: ${selected}`,
      '- Rejected components: bulk import rejected until human review',
      `- Security notes: ${securityNotes}`,
      '',
    );
  }

  await writeTextAtomic('docs/source-audit.md', `${sections.join('\n')}\n`);
  console.log(`Generated docs/source-audit.md for ${manifest.sources.length} sources.`);
  return { sourceCount: manifest.sources.length };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  generateSourceAudit().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}