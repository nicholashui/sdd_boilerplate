import assert from 'node:assert/strict';
import test from 'node:test';
import { textRevision } from '../scripts/lib/spec-core.mjs';
import { validateChangePackage } from '../scripts/lib/spec-validator.mjs';
import { createMemorySnapshot } from './helpers.mjs';

function packageFiles(overrides = {}) {
  const slug = 'sample';
  const manifest = `${JSON.stringify({
    schema_version: '1.0',
    id: 'chg-sample',
    slug,
    title: 'Sample Change',
    summary: 'Validate a complete sample change package',
    authority_mode: 'unispec-authoritative',
    rigor: 'R2',
    risk: 'medium',
    change_type: 'feature',
    classification: 'internal',
    owner: 'human:owner',
    created_at: '2026-07-15T00:00:00.000Z',
  }, null, 2)}\n`;
  const requirements = '# Requirements: Sample Change\n\n## Intent\n\nValidate behavior.\n\n## Non-Goals\n\n- Other behavior.\n\n## Requirement REQ-SAMPLE-001\n\nWHEN validation runs THEN THE SYSTEM SHALL report a result.\n\n### Scenario REQ-SAMPLE-001-S1: Valid result\n\nGIVEN valid input  \nWHEN validation runs  \nTHEN it passes.\n\n## Constraint CON-SAMPLE-001\n\nThe result MUST be deterministic.\n';
  const design = '# Design: Sample Change\n\n## Design DES-SAMPLE-001\n\n**Implements:** REQ-SAMPLE-001\n';
  const tasks = '# Tasks: Sample Change\n\n- [ ] TSK-SAMPLE-001 Implement sample\n  - **Implements:** DES-SAMPLE-001\n  - **Requirements:** REQ-SAMPLE-001\n';
  const traceability = `${JSON.stringify({
    schema_version: '1.0',
    change_id: 'chg-sample',
    requirements: [{ id: 'REQ-SAMPLE-001', test_paths: ['tests/sample.test.mjs'], required_evidence: ['test-run'] }],
    designs: [{ id: 'DES-SAMPLE-001', requirement_ids: ['REQ-SAMPLE-001'] }],
    tasks: [{ id: 'TSK-SAMPLE-001', design_ids: ['DES-SAMPLE-001'], requirement_ids: ['REQ-SAMPLE-001'], code_paths: ['src/sample.mjs'], test_paths: ['tests/sample.test.mjs'] }],
  }, null, 2)}\n`;
  const decision = `${JSON.stringify({
    schema_version: '1.0',
    sequence: 1,
    id: 'evt-sample-1',
    type: 'transition',
    actor: 'human:owner',
    previous_state: null,
    next_state: 'proposed',
    object_revision: textRevision(manifest),
    policy_result: 'pass',
    required_evidence: [],
    recorded_at: '2026-07-15T00:00:00.000Z',
  })}\n`;
  return {
    'specs/changes/sample/manifest.json': manifest,
    'specs/changes/sample/requirements.md': requirements,
    'specs/changes/sample/design.md': design,
    'specs/changes/sample/tasks.md': tasks,
    'specs/changes/sample/traceability.json': traceability,
    'specs/changes/sample/decisions.jsonl': decision,
    'specs/changes/sample/evidence.jsonl': '',
    'src/sample.mjs': 'export const value = true;\n',
    'tests/sample.test.mjs': 'export const test = true;\n',
    ...overrides,
  };
}

test('complete proposed package validates', async () => {
  const result = await validateChangePackage(createMemorySnapshot(packageFiles()), 'sample');
  assert.deepEqual(result.errors, []);
  assert.equal(result.state, 'proposed');
});

test('unknown typed relation is rejected', async () => {
  const files = packageFiles();
  const trace = JSON.parse(files['specs/changes/sample/traceability.json']);
  trace.designs[0].requirement_ids = ['REQ-UNKNOWN-001'];
  files['specs/changes/sample/traceability.json'] = `${JSON.stringify(trace, null, 2)}\n`;
  const result = await validateChangePackage(createMemorySnapshot(files), 'sample');
  assert.ok(result.errors.some((error) => error.includes('unknown requirement REQ-UNKNOWN-001')));
});

test('high risk R1 package is rejected', async () => {
  const files = packageFiles();
  const manifest = JSON.parse(files['specs/changes/sample/manifest.json']);
  manifest.rigor = 'R1';
  manifest.risk = 'high';
  files['specs/changes/sample/manifest.json'] = `${JSON.stringify(manifest, null, 2)}\n`;
  const result = await validateChangePackage(createMemorySnapshot(files), 'sample');
  assert.ok(result.errors.some((error) => error.includes('high risk changes cannot use R1')));
});

test('line endings do not alter canonical specification revisions', () => {
  assert.equal(textRevision('a\r\nb\r\n'), textRevision('a\nb\n'));
});