# Plans

The plan board for TOAST, rendered by pantry serve and read from these files. The files are the
source of truth; the board only projects them.

One file per plan, kebab-case.md, with frontmatter:

```yaml
---
id: matches-the-filename-stem
status: todo | doing | done | blocked
track: engine | games | town | release
depends: []
touches: []
owner: ai | human
---
```

Update status in the same edit as the work it tracks. A finished plan stays here with status done,
so the reasoning stays next to the code it explains. Each milestone ends with the team actually
playing it, so a plan's Gate is a session, not a unit test. What a run actually did lands in
../artifacts/runs/.
