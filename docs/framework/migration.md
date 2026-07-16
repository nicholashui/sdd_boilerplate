# UniSpec Framework Migration

The authoritative framework is `sdd_framework.md`. `npm run framework:migrate` creates the byte-identical project snapshot at `specs/framework/unispec-v3.md` and records both SHA-256 digests in `specs/framework/migration-lock.json`.

`npm run framework:check` is a blocking representation-drift check. It does not rewrite either file.

## Executable Mapping

| UniSpec area | Project implementation |
|---|---|
| Semantic identity and authority | Change manifests, stable IDs, one authority mode, migration lock |
| Requirements, designs, tasks, and typed links | Markdown projections plus `traceability.json` |
| Lifecycle and governance | Append-only `decisions.jsonl`, approval and transition commands |
| Evidence | Append-only `evidence.jsonl`, test-path checks, evidence freshness gates |
| Deterministic policy | `scripts/spec-validate.mjs` and `scripts/spec-gate.mjs` |
| Context and agent integration | Managed rule compilation through `scripts/sync.mjs` |
| Security | Path confinement, static scanning, quarantined downloads, no script execution |
| SpecOps | Pre-commit hook, GitHub Actions, GitLab CI, build and deployment dependencies |
| Conformance | Node test fixtures for valid, invalid, drifted, and untraced changes |

## Scope Honesty

The complete framework text, including discovery hypotheses, research questions, roadmap, benchmarks, governance, licensing recommendations, and deferred scope, is preserved in the migrated snapshot. Those program-level milestones are not reported as completed by this boilerplate. The executable repository provides a local SDD enforcement baseline and does not claim full UniSpec v1 conformance, behavioral certification, external design-partner validation, or completion of the 52-week roadmap.