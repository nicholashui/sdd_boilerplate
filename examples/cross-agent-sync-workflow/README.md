# Cross-Agent Sync Workflow

Edit the authoritative files under `rules/`, `skills/`, `hooks/`, or `mcp-configs/`, then run:

```bash
npm run sync
npm run sync:check
```

Generated agent files preserve content outside managed Markdown blocks and unrelated JSON keys.