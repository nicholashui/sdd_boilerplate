import { defineAdapter } from '../lib/adapter.mjs';

export default defineAdapter({
  id: 'opencode',
  name: 'OpenCode',
  outputs: ['AGENTS.md', '.opencode/README.md'],
  capabilities: ['instructions', 'settings', 'skills', 'mcp'],
});