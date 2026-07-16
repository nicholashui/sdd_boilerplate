# Security

- Git commands use argument arrays, disabled repository hooks, HTTPS GitHub URLs, and project-root-confined targets.
- New clones publish atomically from disposable partial directories.
- Downloaded scripts are never executed.
- Static checks detect first-party secrets, remote shell pipelines, install scripts, and broad MCP filesystem values.
- Change packages, imported text, test output, and evidence remain untrusted inputs to deterministic validation.
- Human approval is required for hooks, governance, credentials, high-risk security changes, waivers, release, and deployment as policy applies.

Run `npm run security -- --strict` when warnings must also block.