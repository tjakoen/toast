---
id: 0005
status: accepted
---
# Copy the BATCH composition engine into src/render.ts

## Context
M0 needs BATCH's two-pass HTMLRewriter engine inside a Durable Object. BATCH's render.ts reads templates with Bun.file and walks directories with node:fs, and a Worker has neither. BATCH already accepts a templates record, so the only Bun-specific parts are the discovery walk and the file read.

## Decision
TOAST carries its own copy of the engine in src/render.ts, with the discovery walk and the file read removed and templates passed in as bundled strings. The passes, the binding vocabulary, the URL scheme guard and the cycle check are BATCH's, unchanged, and the BATCH tests are ported with inline templates. It imports nothing, so the dependency direction in CLAUDE.md holds.

## Consequences
Two copies exist until the Workers entry point goes back into BATCH as its own PR, which docs/overview.md already plans. Until then a fix to render.ts in BATCH has to be carried over by hand. Depending on BATCH directly was rejected because its module imports node:fs at the top, so a Worker bundle would pull in a filesystem it cannot use. The M0 audit (artifacts/reviews/2026-12-19-m0-spike-audit.md) led to Workers-specific fixes in the copy, notably decoded attribute text, one attribute policy for data-bind and prop-attr, an allowlist for prop-as and quote-aware self-closing expansion; those should go back to BATCH with the entry point, and two carried should-fix edges (forwarded literal entity spellings in child props, and raw-text scanning around textarea or quoted props) stay open here.
