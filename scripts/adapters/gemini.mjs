import { defineAdapter } from '../lib/adapter.mjs';

export default defineAdapter({
  id: 'gemini',
  name: 'Gemini CLI',
  outputs: ['GEMINI.md', '.gemini/settings.json'],
  capabilities: ['instructions', 'settings', 'skills', 'hooks', 'mcp'],
});