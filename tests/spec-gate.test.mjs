import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateSpecGate } from '../scripts/lib/spec-gate-core.mjs';
import { scopeRevision } from '../scripts/lib/spec-validator.mjs';
import { textRevision } from '../scripts/lib/spec-core.mjs';
import { createMemorySnapshot } from './helpers.mjs';

function gateSnapshot(state = 'implementing', deploymentApproved = false) {
  const config = {
    schema_version: '1.0',
    enforcement: 'mandatory',
    governed_paths: ['src/**'],
    excluded_paths: ['specs/changes/**'],
    precommit_states: ['implementing', 'evidence_pending', 'verified'],
    ci_states: ['evidence_pending', 'verified'],
    deployment_states: ['verified', 'released'],
  };
  const manifest = `${JSON.stringify({ schema_version: '1.0', id: 'chg-gate', slug: 'gate', title: 'Gate Change', summary: 'Validate gate state and path coverage', authority_mode: 'unispec-authoritative', rigor: 'R2', risk: 'medium', change_type: 'feature', classification: 'internal', owner: 'human:owner', created_at: '2026-07-15T00:00:00.000Z' }, null, 2)}\n`;
  const requirements = '# Requirements: Gate\n\n## Non-Goals\n\n- Other paths.\n\n## Requirement REQ-GATE-001\n\nWHEN invoked THEN THE SYSTEM SHALL validate.\n\n### Scenario REQ-GATE-001-S1: Pass\n\nGIVEN valid input  \nWHEN invoked  \nTHEN it passes.\n\n## Constraint CON-GATE-001\n\nIt MUST be deterministic.\n';
  const design = '# Design\n\n## Design DES-GATE-001\n\n**Implements:** REQ-GATE-001\n';
  const tasks = '# Tasks\n\n- [x] TSK-GATE-001 Implement\n  - **Implements:** DES-GATE-001\n  - **Requirements:** REQ-GATE-001\n';
  const traceabilityObject = { schema_version: '1.0', change_id: 'chg-gate', requirements: [{ id: 'REQ-GATE-001', test_paths: ['tests/gate.test.mjs'], required_evidence: ['test-run'] }], designs: [{ id: 'DES-GATE-001', requirement_ids: ['REQ-GATE-001'] }], tasks: [{ id: 'TSK-GATE-001', design_ids: ['DES-GATE-001'], requirement_ids: ['REQ-GATE-001'], code_paths: ['src/gate.mjs'], test_paths: ['tests/gate.test.mjs'] }] };
  const traceability = `${JSON.stringify(traceabilityObject, null, 2)}\n`;
  let evidence = '';
  const rawFiles = { manifest, requirements, design, tasks, traceability, evidence };
  const transitions = ['proposed', 'clarifying', 'review_ready'];
  const events = transitions.map((next, index) => ({ schema_version: '1.0', sequence: index + 1, id: `transition-${index}`, type: 'transition', actor: 'human:owner', previous_state: index === 0 ? null : transitions[index - 1], next_state: next, object_revision: textRevision(manifest), policy_result: 'pass', required_evidence: [], recorded_at: `2026-07-15T00:00:0${index}.000Z` }));
  for (const scope of ['requirements', 'design', 'tasks']) events.push({ schema_version: '1.0', sequence: events.length + 1, id: `approval-${scope}`, type: 'approval', actor: 'human:reviewer', scope, decision: 'approved', subject_revision: scopeRevision(scope, rawFiles), reason: 'Reviewed', recorded_at: `2026-07-15T00:00:${String(events.length).padStart(2, '0')}.000Z` });
  events.push({ schema_version: '1.0', sequence: events.length + 1, id: 'transition-approved', type: 'transition', actor: 'human:owner', previous_state: 'review_ready', next_state: 'approved', object_revision: textRevision(manifest), policy_result: 'pass', required_evidence: [], recorded_at: '2026-07-15T00:00:10.000Z' });
  if (state !== 'approved') events.push({ schema_version: '1.0', sequence: events.length + 1, id: 'transition-implementing', type: 'transition', actor: 'human:owner', previous_state: 'approved', next_state: 'implementing', object_revision: textRevision(manifest), policy_result: 'pass', required_evidence: [], recorded_at: '2026-07-15T00:00:11.000Z' });
  if (state === 'verified') {
    events.push({ schema_version: '1.0', sequence: events.length + 1, id: 'transition-evidence', type: 'transition', actor: 'human:owner', previous_state: 'implementing', next_state: 'evidence_pending', object_revision: textRevision(manifest), policy_result: 'pass', required_evidence: ['test-run'], recorded_at: '2026-07-15T00:00:12.000Z' });
    evidence = `${JSON.stringify({ schema_version: '1.0', sequence: 1, id: 'evidence-gate', type: 'evidence', actor: 'ci:test', subject: 'REQ-GATE-001', kind: 'test-run', strength: 'verified', result: 'pass', test: 'tests/gate.test.mjs', artifact: 'tests/gate.test.mjs', artifact_digest: textRevision('export const test = true;\n'), spec_revision: textRevision(requirements), observed_at: '2026-07-15T00:00:13.000Z', recorded_at: '2026-07-15T00:00:13.000Z' })}\n`;
    rawFiles.evidence = evidence;
    events.push({ schema_version: '1.0', sequence: events.length + 1, id: 'transition-verified', type: 'transition', actor: 'human:owner', previous_state: 'evidence_pending', next_state: 'verified', object_revision: textRevision(manifest), policy_result: 'pass', required_evidence: [], recorded_at: '2026-07-15T00:00:14.000Z' });
    if (deploymentApproved) {
      events.push({ schema_version: '1.0', sequence: events.length + 1, id: 'approval-deployment', type: 'approval', actor: 'human:deployer', scope: 'deployment', decision: 'approved', subject_revision: scopeRevision('deployment', rawFiles), reason: 'Deployment reviewed', recorded_at: '2026-07-15T00:00:15.000Z' });
    }
  }
  return createMemorySnapshot({
    '.unispec/config.json': `${JSON.stringify(config, null, 2)}\n`,
    'specs/changes/gate/manifest.json': manifest,
    'specs/changes/gate/requirements.md': requirements,
    'specs/changes/gate/design.md': design,
    'specs/changes/gate/tasks.md': tasks,
    'specs/changes/gate/traceability.json': traceability,
    'specs/changes/gate/decisions.jsonl': `${events.map(JSON.stringify).join('\n')}\n`,
    'specs/changes/gate/evidence.jsonl': evidence,
    'src/gate.mjs': 'export const gate = true;\n',
    'tests/gate.test.mjs': 'export const test = true;\n',
  });
}

test('pre-commit gate accepts traced implementing path', async () => {
  const report = await evaluateSpecGate(gateSnapshot(), ['src/gate.mjs'], 'staged');
  assert.equal(report.passed, true, report.errors.join('\n'));
});

test('gate rejects untraced governed path', async () => {
  const report = await evaluateSpecGate(gateSnapshot(), ['src/orphan.mjs'], 'staged');
  assert.equal(report.passed, false);
  assert.ok(report.errors.some((error) => error.includes('no validated specification')));
});

test('CI rejects implementing package before evidence-pending state', async () => {
  const report = await evaluateSpecGate(gateSnapshot(), ['src/gate.mjs'], 'ci');
  assert.equal(report.passed, false);
  assert.ok(report.errors.some((error) => error.includes('allowed ci state')));
});

test('deployment gate requires current deployment approval after verification', async () => {
  const blocked = await evaluateSpecGate(gateSnapshot('verified'), ['src/gate.mjs'], 'deployment');
  assert.equal(blocked.passed, false);
  assert.ok(blocked.errors.some((error) => error.includes('deployment approval is required')));

  const approved = await evaluateSpecGate(gateSnapshot('verified', true), ['src/gate.mjs'], 'deployment');
  assert.equal(approved.passed, true, approved.errors.join('\n'));
});