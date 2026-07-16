import assert from 'node:assert/strict';
import test from 'node:test';

const ADAPTERS = ['claude', 'cursor', 'codex', 'gemini', 'opencode', 'grok-build', 'copilot'];

test('all required adapters expose valid unique descriptors', async () => {
  const adapters = await Promise.all(ADAPTERS.map(async (name) => (await import(`../scripts/adapters/${name}.mjs`)).default));
  assert.equal(new Set(adapters.map((adapter) => adapter.id)).size, ADAPTERS.length);
  assert.deepEqual(new Set(adapters.map((adapter) => adapter.id)), new Set(ADAPTERS));
  for (const adapter of adapters) {
    assert.equal(adapter.schema_version, '1.0');
    assert.equal(adapter.implementation_status, 'minimal');
    assert.ok(adapter.outputs.length > 0);
    assert.ok(adapter.capabilities.length > 0);
    assert.ok(adapter.outputs.every((path) => !/^(?:[A-Za-z]:|\/|\\)/.test(path)));
  }
});