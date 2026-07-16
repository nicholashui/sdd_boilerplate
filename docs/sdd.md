# Specification-Driven Development

SDD is mandatory for governed behavior in this repository. The local profile implements UniSpec principles without claiming completion of the framework's full research roadmap or external conformance program.

## Lifecycle

```text
proposed -> clarifying -> review_ready -> approved -> implementing
         -> evidence_pending -> verified -> released -> archived
```

Transitions and approvals are append-only events. Agents may propose artifacts and run deterministic checks, but cannot create a real human approval. R2 is the default. High and critical risk reject R1 and add security or independent review requirements.

## Gates

- Pre-commit reads staged blobs and blocks untraced governed paths.
- CI accepts only evidence-pending or verified packages before build.
- Deployment accepts only verified or released packages.
- Framework, specification, approval, artifact, and evidence drift invalidate affected gates.