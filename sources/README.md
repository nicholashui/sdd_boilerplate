# Source Manifests

`manifest.json` is the authoritative list of Git repositories that may be downloaded. `docs-manifest.json` records documentation references. `source-lock.json` records actual download results and immutable commit metadata.

Downloaded repositories live under `external/sources/`, are ignored by Git, remain untrusted, and are never executed or imported automatically.