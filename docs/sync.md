# Agent Synchronization

`rules/`, `skills/`, `hooks/`, and `mcp-configs/` are first-party sources. `npm run sync` emits managed guidance for Claude Code, Cursor, Codex, Gemini CLI, OpenCode, Grok Build, GitHub Copilot, and generic AGENTS consumers.

Markdown output uses managed markers and preserves user content outside them. JSON output preserves unrelated keys. `npm run sync -- --dry-run` previews changes; `npm run sync:check` blocks stale output.