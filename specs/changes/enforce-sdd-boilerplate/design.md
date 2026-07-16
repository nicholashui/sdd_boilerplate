# Design: Enforce SDD Boilerplate

## Overview

The implementation separates trusted first-party policy and deterministic controls from downloaded untrusted sources. A dependency-free Node command layer owns source handling, specification lifecycle, agent synchronization, security checks, and project generation. Git hooks and CI/CD consume the same validator and gate model.

## Design DES-ENFORCE-SDD-BOILERPLATE-001

**Implements:** REQ-ENFORCE-SDD-BOILERPLATE-001, REQ-ENFORCE-SDD-BOILERPLATE-002

Provide the required repository structure, exact source manifests, safe filesystem and Git libraries, atomic source download, metadata lock, audit generation, doctor, static security, bootstrap routing, and downstream project generation. Git processes use structured argument arrays, disabled hooks, long-path support, and repository-confined targets.

## Design DES-ENFORCE-SDD-BOILERPLATE-002

**Implements:** REQ-ENFORCE-SDD-BOILERPLATE-003

Keep `sdd_framework.md` as the native authoritative source. Migrate an exact snapshot to `specs/framework/unispec-v3.md` and record source and target SHA-256 digests, authority mode, migration tool, and preservation claim in a lock file. Support both working-tree and Git-index checks.

## Design DES-ENFORCE-SDD-BOILERPLATE-003

**Implements:** REQ-ENFORCE-SDD-BOILERPLATE-004, REQ-ENFORCE-SDD-BOILERPLATE-005

Represent each change as seven artifacts under `specs/changes/<slug>/`. Use stable IDs, typed JSON trace relations, EARS Markdown projections, append-only JSON Lines decisions and evidence, canonical text revisions, and risk-aware approval scopes. Validate through working-tree, staged-index, or in-memory snapshots.

## Design DES-ENFORCE-SDD-BOILERPLATE-004

**Implements:** REQ-ENFORCE-SDD-BOILERPLATE-006, REQ-ENFORCE-SDD-BOILERPLATE-007

Route local review, pre-commit, CI, and deployment through the same path-coverage gate. Pre-commit reads staged blobs. CI accepts evidence-pending or verified work before tests and build. Deployment accepts verified or released work and remains a dependency of optional deploy jobs.

## Design DES-ENFORCE-SDD-BOILERPLATE-005

**Implements:** REQ-ENFORCE-SDD-BOILERPLATE-008

Compile seven rule files plus skill, hook, MCP, and lifecycle summaries into ten agent targets. Preserve user Markdown outside managed markers and unrelated JSON keys. Keep MCP empty by default. Expose minimal adapter descriptors for each supported harness.

## Design DES-ENFORCE-SDD-BOILERPLATE-006

**Implements:** REQ-ENFORCE-SDD-BOILERPLATE-009

Use Node's built-in test runner for deterministic unit, integration, negative, drift, and generation tests. Use isolated temporary Git repositories for real hook behavior. Record final test evidence against each requirement only after all acceptance checks pass.

## Components and Interfaces

- Source lifecycle: `source-download.mjs`, `source-audit.mjs`, `security.mjs`, and supporting safe libraries.
- Framework lifecycle: `framework-migrate.mjs` and migration lock.
- Specification lifecycle: generator, validator, transition, approval, evidence, and gate commands.
- Delivery enforcement: repository-local pre-commit hook, GitHub Actions, and GitLab CI.
- Harness distribution: source rules, skills, hooks, MCP config, adapters, and deterministic sync.
- Verification: Node tests, doctor, review, bootstrap router, and append-only evidence.

## Data and Control Flow

```mermaid
flowchart TD
    A[Authoritative contracts] --> B[Generated change package]
    B --> C[Human approvals]
    C --> D[Implementation and tests]
    D --> E[Staged pre-commit gate]
    E --> F[CI specification gate]
    F --> G[Tests and build]
    G --> H[Verified evidence]
    H --> I[Deployment gate]
```

## Error Handling

Validation, trace, evidence, policy, security, and configuration failures use non-zero exit codes. Clone failures are recorded before required failures terminate. Lifecycle mutation commands validate candidate events before appending them.

## Security

Treat specifications, source repositories, package files, agent output, tests, and evidence as untrusted. Confine paths, reject traversal and broad patterns, never execute source scripts, block first-party secrets, and require human approval for high-impact decisions.

## Testing Strategy

The suite covers manifest invariants, URL and profile safety, source audits, generated output, adapters, package validation, line-ending determinism, path trace gates, hook installation, and downstream project creation. Manual isolated Git flows supplement the automated suite for code-only commit refusal and traced commit acceptance.