---
name: planning
description: "Use when: starting a feature, module, bugfix, migration, refactor, security remediation, operational change, or other governed code change that needs an SDD package."
---

# Plan A Governed Change

1. Run `npm run spec:new -- --name <kebab-case-name>` with explicit risk, rigor, owner, code paths, and test paths.
2. Refine `requirements.md` into testable EARS conditions with stable requirement and scenario IDs.
3. Refine `design.md`, `tasks.md`, and `traceability.json` without changing IDs casually.
4. Run `npm run spec:validate` after every material update.
5. Move through clarification and review states; do not self-record human approvals.