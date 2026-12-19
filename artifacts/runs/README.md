# Run reports

One file per run, YYYY-MM-DD-slug.md, with this frontmatter:

```yaml
---
date: YYYY-MM-DD
plan: the plan id this run moved
gates: pass | fail | partial
---
```

Paste gate output verbatim, name what was not done, and name what needs human eyes separately. A
claim of "verified" with no report attached is treated as unverified.
