# Testing and Evidence

- Derive tests from stable requirement and scenario IDs.
- Every requirement must have at least one declared test reference before implementation can be verified.
- Keep test references, task references, and executable test paths consistent.
- Record deterministic check results with producer, timestamp, subject, revision or artifact digest, and evidence strength.
- Treat a passing test as supporting evidence, not proof that every interpretation or edge case is satisfied.
- Include negative, boundary, security, and regression cases appropriate to risk.
- Block stale, missing, contradicted, or forged evidence at the applicable lifecycle gate.