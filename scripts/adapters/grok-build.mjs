import { defineAdapter } from '../lib/adapter.mjs';

export default defineAdapter({
  id: 'grok-build',
  name: 'Grok Build',
  outputs: ['AGENTS.md'],
  capabilities: ['instructions', 'skills'],
});