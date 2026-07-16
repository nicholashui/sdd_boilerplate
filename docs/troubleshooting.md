# Troubleshooting

## A Commit Is Blocked

Run `npm run spec:validate`, then `npm run spec:gate -- --format json`. Confirm the changed path is declared by a task and the package state is allowed for pre-commit.

## CI Is Blocked

CI requires `evidence_pending` or `verified`. Complete task checkboxes and transition from `implementing` only after declared implementation and tests exist.

## Deployment Is Blocked

Deployment requires current verified evidence and an allowed deployment state. Release also requires a current deployment approval.

## A Clone Fails On Windows

Use a current Git for Windows and confirm long paths are enabled by policy. The downloader already passes `core.longpaths=true`; failed partial clones are removed and never published as completed targets.

## Generated Agent Files Are Stale

Run `npm run sync`, review the managed changes, then rerun `npm run sync:check`.