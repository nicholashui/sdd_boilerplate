import { defineAdapter } from '../lib/adapter.mjs';

export default defineAdapter({
  id: 'claude',
  name: 'Claude Code',
  outputs: ['CLAUDE.md', '.claude/settings.json'],
  capabilities: ['instructions', 'settings', 'skills', 'hooks', 'mcp'],
});