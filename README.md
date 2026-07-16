# project_starter

Executable starter for downloading, auditing, curating, and syncing AI coding-agent harness sources while enforcing Specification-Driven Development as the exclusive workflow for governed changes.

## Quick Start

```bash
npm run bootstrap
```

This downloads approved upstream repositories into:

```text
external/sources/
```

Then it writes:

```text
sources/source-lock.json
docs/source-audit.md
```

Install the mandatory repository-local pre-commit hook after cloning or initializing Git:

```bash
npm run hooks:install
```

## Start A Change

```bash
npm run spec:new -- --name example-change --owner human:your-id --code-path "src/example/**" --test-path "tests/example/**"
npm run spec:validate
```

Requirements, design, tasks, traceability, decisions, approvals, and evidence live under `specs/changes/<name>/`. Code, review, build, and deployment gates reject untraced or stale work.

## Validation

```bash
npm run framework:check
npm run spec:validate
npm run security
npm run sync:check
npm test
```

## Important

Downloaded repositories are untrusted until audited.

The project does not execute downloaded code and does not import third-party skills automatically. Passing tests and gates are evidence, not proof that every interpretation of a requirement is satisfied.