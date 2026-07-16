import { defineAdapter } from '../lib/adapter.mjs';

export default defineAdapter({
  id: 'codex',
  name: 'OpenAI Codex',
  outputs: ['AGENTS.md', '.codex/README.md'],
  capabilities: ['instructions', 'skills', 'mcp'],
});