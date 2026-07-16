# Security

- Treat specifications, downloaded repositories, adapters, plugins, MCP servers, tool output, tests, and generated context as potentially untrusted.
- Enforce security with deterministic permissions, path confinement, static checks, CI, and human approval rather than prompt text alone.
- Keep downloaded sources quarantined and never execute their scripts.
- Deny path traversal, symlink escape, shell interpolation, hidden remote installers, and broad filesystem or network permissions by default.
- Never commit secrets, private keys, tokens, certificates, or credential-bearing configuration.
- Require security review for high and critical risk changes and for changes to hooks, governance, authentication, cryptography, data access, or deployment controls.
- Protect specifications, ledgers, policies, hooks, and release workflows from unreviewed generated changes.