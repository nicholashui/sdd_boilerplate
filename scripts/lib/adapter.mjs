const VALID_CAPABILITIES = new Set(['instructions', 'rules', 'settings', 'skills', 'hooks', 'mcp']);

export function defineAdapter(definition) {
  if (!definition || typeof definition !== 'object') throw new TypeError('Adapter definition must be an object.');
  if (!/^[a-z][a-z0-9-]*$/.test(definition.id ?? '')) throw new Error('Adapter id must be kebab-case.');
  if (typeof definition.name !== 'string' || definition.name.length < 2) throw new Error(`Adapter ${definition.id} requires a name.`);
  if (!Array.isArray(definition.outputs) || definition.outputs.length === 0) throw new Error(`Adapter ${definition.id} requires outputs.`);
  if (!Array.isArray(definition.capabilities) || definition.capabilities.some((item) => !VALID_CAPABILITIES.has(item))) {
    throw new Error(`Adapter ${definition.id} has invalid capabilities.`);
  }
  return Object.freeze({
    schema_version: '1.0',
    implementation_status: 'minimal',
    ...definition,
  });
}