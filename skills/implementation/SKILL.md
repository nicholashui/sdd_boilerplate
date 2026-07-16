---
name: implementation
description: "Use when: implementing an approved SDD task with declared code and test paths while preserving requirement, design, task, and evidence traceability."
---

# Implement An Approved Task

1. Confirm the package is `approved` or `implementing` and all required approvals are current.
2. Work only within the task's declared code and test paths.
3. Keep the requirement and design visible; propose specification changes before behavior outside scope.
4. Add tests mapped to requirement IDs.
5. Mark only completed task checkboxes and run `npm run spec:gate` before submission.