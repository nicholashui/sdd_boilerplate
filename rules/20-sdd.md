# Specification-Driven Development

Specification-Driven Development is the exclusive workflow for governed project changes.

- Create a change package with `npm run spec:new -- --name <name>` before changing implementation, configuration, build, or deployment behavior.
- Use one declared authoritative source. Generated projections are never authoritative.
- Use R2 Spec-Anchored rigor by default. R1 is permitted only for low-risk work; high and critical risk require R2 or R3.
- Record requirements, EARS acceptance conditions, constraints, design elements, implementation tasks, code references, test references, and required evidence with stable IDs.
- Link design elements to requirements, tasks to design elements, code to tasks and requirements, and tests to requirements.
- Treat trace links as claims and passing tests as evidence, not proof of satisfaction.
- Record lifecycle transitions, approvals, waivers, and evidence as append-only JSON Lines events.
- Require human identities for requirement, design, task, security, and deployment approvals. Agents may propose but may not approve their own work.
- Do not implement until the specification has reached the approved lifecycle state.
- Keep implementation and test paths aligned with the active change package. Untraced governed changes are blocked.
- Revalidate evidence when implementation, tests, policy, dependencies, runtime, or specification revisions drift.
- Run `npm run spec:validate` while authoring and `npm run spec:gate` before review, build, release, or deployment.