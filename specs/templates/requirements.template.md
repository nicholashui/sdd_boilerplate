# Requirements: {{TITLE}}

## Intent

{{SUMMARY}}

## Non-Goals

- Behavior outside the declared change scope is not modified.

## Requirement {{REQUIREMENT_ID}}

**Strength:** MUST

**User Story:** As a project stakeholder, I want {{SUMMARY_LOWER}}, so that the change is reviewable and verifiable.

### Acceptance Criteria

1. WHEN the change is implemented THEN THE SYSTEM SHALL {{SUMMARY_LOWER}}.
2. IF validation detects a mismatch between this specification and implementation THEN THE SYSTEM SHALL block the applicable lifecycle gate.

### Scenario {{REQUIREMENT_ID}}-S1: Validated change

GIVEN this change package is approved  
WHEN its implementation is submitted  
THEN the declared tests and trace links pass deterministic validation.

## Constraint {{CONSTRAINT_ID}}

The change MUST preserve repository security controls and MUST NOT execute downloaded third-party code.