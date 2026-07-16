---
name: review
description: "Use when: reviewing a proposed implementation for specification completeness, trace coverage, approval freshness, evidence quality, and behavioral drift."
---

# Review A Governed Change

1. Run `npm run framework:check`, `npm run spec:validate`, and `npm run review`.
2. Compare requirements, scenarios, constraints, design, tasks, changed paths, and tests.
3. Lead with defects, untraced behavior, stale evidence, unsafe waivers, and missing negative tests.
4. Verify required human approvals are bound to current revisions.
5. Do not convert an automated pass into human approval.