# Design: {{TITLE}}

## Overview

{{SUMMARY}}

## Design {{DESIGN_ID}}

**Implements:** {{REQUIREMENT_ID}}

The implementation is confined to the code paths declared in `traceability.json`. It uses deterministic validation and existing repository abstractions.

## Components and Interfaces

- Change implementation: fulfills {{REQUIREMENT_ID}}.
- Validation: cross-references specification IDs, code paths, tests, and evidence.

## Data and Control Flow

```mermaid
flowchart TD
    A[Approved specification] --> B[Implementation task]
    B --> C[Automated tests]
    C --> D[Evidence and gate validation]
```

## Error Handling

Validation failures return non-zero exit codes and block commit, review, build, or deployment as configured.

## Security

Inputs are treated as untrusted, paths remain repository-confined, and external source scripts are never executed.

## Testing Strategy

The test paths in `traceability.json` verify {{REQUIREMENT_ID}} and include a failure-path assertion.