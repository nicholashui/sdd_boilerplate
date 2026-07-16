import { defineAdapter } from '../lib/adapter.mjs';

export default defineAdapter({
  id: 'copilot',
  name: 'GitHub Copilot',
  outputs: ['AGENTS.md', '.github/copilot-instructions.md'],
  capabilities: ['instructions', 'skills', 'hooks', 'mcp'],
});