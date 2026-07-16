import { readJson } from './fs-safe.mjs';
import { validateGitUrl } from './git.mjs';

export const SOURCE_PROFILES = new Set(['all', 'core', 'official', 'discovery']);
const REQUIRED_FIELDS = ['id', 'name', 'url', 'target', 'type', 'priority', 'tier', 'quarantine', 'import_policy', 'purpose'];

export function validateSourceManifest(manifest) {
  const errors = [];
  if (manifest?.schema_version !== '1.0') {
    errors.push('schema_version must be "1.0".');
  }
  if (!Array.isArray(manifest?.sources)) {
    errors.push('sources must be an array.');
    return errors;
  }

  const ids = new Set();
  for (const [index, source] of manifest.sources.entries()) {
    const label = source?.id || `sources[${index}]`;
    for (const field of REQUIRED_FIELDS) {
      if (!(field in (source ?? {})) || source[field] === '') {
        errors.push(`${label}: missing ${field}.`);
      }
    }
    if (typeof source?.enabled !== 'boolean') {
      errors.push(`${label}: enabled must be boolean.`);
    }
    if (ids.has(source?.id)) {
      errors.push(`${label}: duplicate source id.`);
    }
    ids.add(source?.id);
    if (typeof source?.target !== 'string' || !source.target.startsWith('external/sources/')) {
      errors.push(`${label}: target must start with external/sources/.`);
    }
    if (source?.type !== 'git') {
      errors.push(`${label}: only git sources are supported.`);
    }
    try {
      validateGitUrl(source?.url);
    } catch (error) {
      errors.push(`${label}: ${error.message}`);
    }
  }
  return errors;
}

export async function loadSourceManifest(options = {}) {
  const manifest = await readJson('sources/manifest.json', options);
  const errors = validateSourceManifest(manifest);
  if (errors.length > 0) {
    throw new Error(`Invalid sources/manifest.json:\n- ${errors.join('\n- ')}`);
  }
  return manifest;
}

export function selectSources(manifest, profile = manifest.default_profile ?? 'all') {
  if (!SOURCE_PROFILES.has(profile)) {
    throw new Error(`Unknown source profile: ${profile}`);
  }
  return manifest.sources.filter((source) => source.enabled && (profile === 'all' || source.tier === profile));
}