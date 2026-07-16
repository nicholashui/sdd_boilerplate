# Requirements: Enforce SDD Boilerplate

## Intent

Implement the executable `project_starter` repository, preserve the complete UniSpec framework, and enforce Specification-Driven Development from change initiation through commit, review, build, verification, release, and deployment.

## Non-Goals

- This bootstrap does not claim completion of UniSpec's research roadmap, external conformance certification, hosted services, or behavioral benchmark program.
- This bootstrap does not execute, install, or bulk-import downloaded third-party code.
- This bootstrap does not modify global coding-agent configuration.

## Requirement REQ-ENFORCE-SDD-BOILERPLATE-001

**Strength:** MUST

**User Story:** As a maintainer, I want the complete dependency-free starter structure, so that the repository can bootstrap itself and generate downstream projects consistently.

### Acceptance Criteria

1. WHEN the repository is initialized THEN THE SYSTEM SHALL provide every required directory, manifest, script, rule, document, adapter, example, and test declared by `project_starter.md`.
2. WHEN a downstream project is generated THEN THE SYSTEM SHALL replace project metadata, exclude downloaded sources and local change history, and refuse a non-empty target without explicit force approval.

### Scenario REQ-ENFORCE-SDD-BOILERPLATE-001-S1: Complete downstream scaffold

GIVEN a new empty target  
WHEN create mode runs without source download  
THEN the generated project contains executable infrastructure and no inherited Git history or downloaded repository.

## Requirement REQ-ENFORCE-SDD-BOILERPLATE-002

**Strength:** MUST

**User Story:** As a security-conscious maintainer, I want upstream repositories downloaded and audited without execution, so that reference material remains quarantined and reproducible.

### Acceptance Criteria

1. WHEN an enabled source is missing THEN THE SYSTEM SHALL clone it shallowly into a confined partial target and publish it only after a successful checkout.
2. WHEN a source exists THEN THE SYSTEM SHALL fetch and fast-forward it without executing hooks or repository scripts.
3. IF a required source operation fails THEN THE SYSTEM SHALL record the failure in `source-lock.json` and exit non-zero.
4. WHEN auditing sources THEN THE SYSTEM SHALL produce one complete section per manifest entry and reject automatic bulk import.

### Scenario REQ-ENFORCE-SDD-BOILERPLATE-002-S1: Safe source handling

GIVEN an enabled untrusted source  
WHEN download, metadata inspection, audit, and security checks run  
THEN no downloaded script is executed and provenance is recorded.

## Requirement REQ-ENFORCE-SDD-BOILERPLATE-003

**Strength:** MUST

**User Story:** As a framework adopter, I want all UniSpec content preserved in the project, so that no guideline, constraint, roadmap item, or technical requirement is silently lost.

### Acceptance Criteria

1. WHEN framework migration runs THEN THE SYSTEM SHALL copy `sdd_framework.md` byte-for-byte into `specs/framework/unispec-v3.md`.
2. WHEN framework validation runs THEN THE SYSTEM SHALL compare source, target, authority mode, and SHA-256 lock digests.
3. IF either working-tree or staged framework content drifts THEN THE SYSTEM SHALL block the applicable check.

### Scenario REQ-ENFORCE-SDD-BOILERPLATE-003-S1: Lossless framework migration

GIVEN the authoritative framework document  
WHEN migration and drift checks complete  
THEN source and target bytes and digests are identical.

## Requirement REQ-ENFORCE-SDD-BOILERPLATE-004

**Strength:** MUST

**User Story:** As a contributor, I want every governed change to start from generated specifications, so that requirements, design, tasks, traceability, decisions, and evidence exist before implementation.

### Acceptance Criteria

1. WHEN `spec:new` starts a feature, module, or code change THEN THE SYSTEM SHALL generate seven required artifacts with stable change, requirement, design, task, constraint, and scenario IDs.
2. WHEN risk is high or critical THEN THE SYSTEM SHALL reject R1 rigor.
3. IF a change package already exists THEN THE SYSTEM SHALL refuse to overwrite it.

### Scenario REQ-ENFORCE-SDD-BOILERPLATE-004-S1: Generated package

GIVEN a unique kebab-case change name  
WHEN the generator runs  
THEN a proposed R2 package is complete and contains no unresolved template variable.

## Requirement REQ-ENFORCE-SDD-BOILERPLATE-005

**Strength:** MUST

**User Story:** As a reviewer, I want deterministic cross-reference and drift validation, so that prose claims, typed links, paths, approvals, and evidence cannot silently diverge.

### Acceptance Criteria

1. WHEN specification validation runs THEN THE SYSTEM SHALL cross-reference Markdown IDs with the trace graph and reject unknown or duplicate relations.
2. WHEN lifecycle state requires implementation or evidence THEN THE SYSTEM SHALL verify declared files, completed tasks, required approvals, artifact digests, and evidence freshness.
3. IF substantive approved content changes THEN THE SYSTEM SHALL mark the affected approval stale while allowing task checkbox status to change independently.
4. WHEN textual revisions are hashed THEN THE SYSTEM SHALL canonicalize line endings for cross-platform reproducibility.

### Scenario REQ-ENFORCE-SDD-BOILERPLATE-005-S1: Drift detection

GIVEN an approved package with typed links  
WHEN a linked artifact, requirement, design, task, test, approval, or evidence revision changes  
THEN deterministic validation reports the inconsistency and blocks the gate.

## Requirement REQ-ENFORCE-SDD-BOILERPLATE-006

**Strength:** MUST

**User Story:** As a repository owner, I want a mandatory pre-commit hook, so that staged code cannot be committed without a validated specification in an allowed state.

### Acceptance Criteria

1. WHEN the hook is installed THEN THE SYSTEM SHALL configure only the repository-local `core.hooksPath`.
2. WHEN a commit is attempted THEN THE SYSTEM SHALL validate staged framework bytes, staged specification blobs, lifecycle state, and changed-path trace coverage.
3. IF a staged governed path is untraced THEN THE SYSTEM SHALL block the commit and leave `HEAD` unchanged.

### Scenario REQ-ENFORCE-SDD-BOILERPLATE-006-S1: Code-only commit blocked

GIVEN a staged governed code change without a matching package  
WHEN Git invokes pre-commit  
THEN the commit exits non-zero before a new commit is created.

## Requirement REQ-ENFORCE-SDD-BOILERPLATE-007

**Strength:** MUST

**User Story:** As a release owner, I want CI/CD gates ordered before build and deployment, so that incomplete or misaligned specifications cannot advance through delivery.

### Acceptance Criteria

1. WHEN CI evaluates a change THEN THE SYSTEM SHALL run framework, specification, security, and generated-output checks before tests and build.
2. WHEN a deployment is requested THEN THE SYSTEM SHALL require a verified or released package before an optional deployment command can run.
3. IF a package remains only in implementing state THEN THE SYSTEM SHALL reject CI and deployment gates.

### Scenario REQ-ENFORCE-SDD-BOILERPLATE-007-S1: Ordered pipeline

GIVEN a governed change in CI  
WHEN pipeline jobs are evaluated  
THEN specification gate precedes tests, tests precede build, and deployment gate precedes deploy.

## Requirement REQ-ENFORCE-SDD-BOILERPLATE-008

**Strength:** MUST

**User Story:** As a cross-agent team, I want reproducible harness guidance and least-privilege defaults, so that every supported coding agent receives the same mandatory SDD policy.

### Acceptance Criteria

1. WHEN sync runs THEN THE SYSTEM SHALL compile rules, skill inventory, hook inventory, MCP posture, and lifecycle commands into all required agent targets.
2. WHEN generated output already matches THEN THE SYSTEM SHALL leave file bytes and timestamps unchanged.
3. WHEN MCP defaults are loaded THEN THE SYSTEM SHALL enable zero servers and require human approval for optional servers.
4. WHEN static security runs THEN THE SYSTEM SHALL block first-party secrets and report suspicious source or MCP behavior without executing it.

### Scenario REQ-ENFORCE-SDD-BOILERPLATE-008-S1: Deterministic harness sync

GIVEN current first-party harness sources  
WHEN sync runs twice  
THEN all ten outputs remain current with one managed block and no duplicate content.

## Requirement REQ-ENFORCE-SDD-BOILERPLATE-009

**Strength:** MUST

**User Story:** As a maintainer, I want lifecycle enforcement verified end-to-end, so that generator, review, commit, CI, evidence, release, and deployment behavior is executable rather than documentary.

### Acceptance Criteria

1. WHEN the Node test suite runs THEN THE SYSTEM SHALL verify positive, negative, security, drift, generation, adapter, sync, and gate behavior without network access.
2. WHEN acceptance commands run THEN THE SYSTEM SHALL report actual doctor, download, audit, security, sync, and test outcomes.
3. WHEN evidence is recorded THEN THE SYSTEM SHALL bind it to declared tests, current requirement revisions, and current artifact digests.

### Scenario REQ-ENFORCE-SDD-BOILERPLATE-009-S1: End-to-end evidence

GIVEN the completed implementation and test suite  
WHEN all acceptance commands pass  
THEN the change may advance to verified with append-only evidence.

## Constraint CON-ENFORCE-SDD-BOILERPLATE-001

The implementation MUST use Node.js 20 or newer and built-in modules only for runtime bootstrap scripts.

## Constraint CON-ENFORCE-SDD-BOILERPLATE-002

The implementation MUST preserve repository-root path confinement and MUST NOT execute downloaded third-party code.

## Constraint CON-ENFORCE-SDD-BOILERPLATE-003

Automated checks MUST remain deterministic; passing tests are supporting evidence and MUST NOT be represented as proof of every natural-language interpretation.