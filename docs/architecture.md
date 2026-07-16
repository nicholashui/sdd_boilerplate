# Architecture

```mermaid
flowchart TD
    A[Authoritative contracts] --> B[Rules and SDD templates]
    B --> C[Change packages]
    C --> D[Deterministic validator]
    D --> E[Pre-commit and CI gates]
    D --> F[Evidence and decision ledgers]
    B --> G[Agent sync]
    H[Source manifest] --> I[Quarantined downloads]
    I --> J[Source lock and audit]
```

The project separates authoritative contracts, generated projections, downloaded untrusted sources, audited metadata, and curated first-party imports. The complete UniSpec framework is preserved under `specs/framework/`, while the executable local profile focuses on deterministic R1-R3 package validation, trace coverage, evidence freshness, and lifecycle gates.