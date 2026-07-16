---
name: security
description: "Use when: changing authentication, cryptography, data access, hooks, governance, deployment, MCP permissions, or other high-impact security surfaces."
---

# Secure A Governed Change

1. Raise risk and rigor before implementation when the change affects protected surfaces.
2. Model prompt injection, path escape, command injection, secret egress, evidence forgery, replay, and supply-chain threats.
3. Keep downloaded sources quarantined and never execute their scripts.
4. Run `npm run security` and risk-appropriate adversarial tests.
5. Require current security and independent approvals when policy demands them.