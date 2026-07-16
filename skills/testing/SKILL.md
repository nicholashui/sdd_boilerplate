---
name: testing
description: "Use when: deriving executable tests and trusted evidence from SDD requirements, scenarios, constraints, risk, and declared test references."
---

# Test And Record Evidence

1. Derive positive, negative, boundary, security, and regression cases appropriate to risk.
2. Keep each executable test under a path declared for its requirement.
3. Run tests through trusted local or CI automation.
4. Record evidence with `npm run spec:evidence -- --change <slug> --requirement <id> --test <path>`.
5. Treat passing tests as supporting evidence, not proof of every interpretation.