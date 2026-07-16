# Usage

## Bootstrap Sources

```bash
npm run sources:download
npm run sources:audit
npm run security
```

## Govern A Change

1. Generate a package with `npm run spec:new -- --name <slug>`.
2. Refine requirements, design, tasks, and traceability.
3. Move through lifecycle states with `npm run spec:transition`.
4. Record real human decisions with `npm run spec:approve`.
5. Implement only declared paths and complete task checkboxes.
6. Record trusted test evidence with `npm run spec:evidence`.
7. Run the local, CI, or deployment gate.

Use `npm run spec:validate -- --format json` and `npm run spec:gate -- --format json` for machine-readable output.