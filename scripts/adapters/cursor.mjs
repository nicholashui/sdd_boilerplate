import { defineAdapter } from '../lib/adapter.mjs';

export default defineAdapter({
  id: 'cursor',
  name: 'Cursor',
  outputs: ['.cursor/rules/project-starter.mdc'],
  capabilities: ['rules', 'skills', 'mcp'],
});