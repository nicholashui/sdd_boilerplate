---
name: lifecycle
description: "Use when: moving an SDD change through proposed, clarifying, review, approval, implementation, evidence, verification, release, or archive states."
---

# Manage The SDD Lifecycle

1. Use `npm run spec:transition` for allowed append-only state changes.
2. Use `npm run spec:approve` only for a real human or team decision tied to the current revision.
3. Complete tasks before entering `evidence_pending`.
4. Require fresh verified or attested evidence before entering `verified`.
5. Require deployment approval and the deployment gate before release or deployment.