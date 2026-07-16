# Tasks: Enforce SDD Boilerplate

- [x] TSK-ENFORCE-SDD-BOILERPLATE-001 Implement starter and source lifecycle
  - Create the dependency-free package, required hierarchy, safe libraries, source downloader, lock, audit, doctor, security scanner, router, and downstream generator.
  - **Implements:** DES-ENFORCE-SDD-BOILERPLATE-001
  - **Requirements:** REQ-ENFORCE-SDD-BOILERPLATE-001, REQ-ENFORCE-SDD-BOILERPLATE-002

- [x] TSK-ENFORCE-SDD-BOILERPLATE-002 Migrate and lock the complete framework
  - Preserve all framework bytes, record digests and authority, document executable mappings, and detect working or staged drift.
  - **Implements:** DES-ENFORCE-SDD-BOILERPLATE-002
  - **Requirements:** REQ-ENFORCE-SDD-BOILERPLATE-003

- [x] TSK-ENFORCE-SDD-BOILERPLATE-003 Implement specification generation and validation
  - Generate complete packages, enforce typed links and lifecycle policy, bind approvals and evidence to canonical revisions, and detect drift.
  - **Implements:** DES-ENFORCE-SDD-BOILERPLATE-003
  - **Requirements:** REQ-ENFORCE-SDD-BOILERPLATE-004, REQ-ENFORCE-SDD-BOILERPLATE-005

- [x] TSK-ENFORCE-SDD-BOILERPLATE-004 Enforce commit, CI, review, and deployment gates
  - Install repository-local hooks, inspect staged blobs, map changed paths to tasks, and order both CI systems before build and deployment.
  - **Implements:** DES-ENFORCE-SDD-BOILERPLATE-004
  - **Requirements:** REQ-ENFORCE-SDD-BOILERPLATE-006, REQ-ENFORCE-SDD-BOILERPLATE-007

- [x] TSK-ENFORCE-SDD-BOILERPLATE-005 Synchronize cross-agent harness guidance
  - Create rules, skills, hooks, MCP defaults, adapters, examples, memory, documentation, and deterministic generated agent outputs.
  - **Implements:** DES-ENFORCE-SDD-BOILERPLATE-005
  - **Requirements:** REQ-ENFORCE-SDD-BOILERPLATE-008

- [x] TSK-ENFORCE-SDD-BOILERPLATE-006 Verify end-to-end lifecycle behavior
  - Add automated and isolated integration tests, run all acceptance commands, record actual source results, and append current evidence.
  - **Implements:** DES-ENFORCE-SDD-BOILERPLATE-006
  - **Requirements:** REQ-ENFORCE-SDD-BOILERPLATE-009

## Task Dependencies

```mermaid
flowchart TD
    T1[TSK-001 Starter and sources] --> T2[TSK-002 Framework migration]
    T2 --> T3[TSK-003 Specification lifecycle]
    T3 --> T4[TSK-004 Delivery gates]
    T3 --> T5[TSK-005 Harness sync]
    T4 --> T6[TSK-006 End-to-end verification]
    T5 --> T6
```