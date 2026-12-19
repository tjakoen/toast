---
date: 2026-12-19
plan: m7-toast-town
gates: partial
---

# Repo scaffold, painted town, loader

## What changed

- Scaffolded the repo to the standards: README, CLAUDE.md, PLAN.md, DOCS.md, plans/ for PANTRY,
  design/ to DESIGN-STANDARD (architecture, two flows, four decisions, requirements).
- Wrote the room rules (src/room-state.ts) with 21 tests, the HTML fragments, the Durable Object
  and the Worker.
- Cut the three Gemini sheets into 65 sprites plus split character legs; built the CSS 3D town
  (public/town) with a real preloader, the ribbon back in the scene, and a slot for spinning
  windmill sails.
- Added the toast flavor of GRAIN as a token override (public/styles/toast.css).

## Gates

bun run check:

```
$ tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.test.json
```

bun test:

```
bun test v1.4.4 (38afee6c8)

 21 pass
 0 fail
 155 expect() calls
Ran 21 tests across 2 files. [6.00ms]
```

wrangler deploy --dry-run: built, bindings env.ROOMS (RoomDO) and env.ASSETS.

Live run with wrangler dev and two sockets: both players joined, Ana became host, walking into
the Oven's circle pushed "The Oven is leading, 1 of 2" to the other phone, and a duplicate name
came back as a readable error. That run found the unescaped error message, fixed in room.ts.

## Not done

- proof check and pantry serve were not run: both fetch BATCH from the GitHub API, which this
  session's network blocks. Run them locally.
- bun.lock was generated without @tjakoen/pantry for the same reason. The first local bun install
  adds it; commit that lockfile.
- The town prototype hardcodes colors instead of reading toast.css tokens (tracked in m7).
- No browser e2e or axe scan yet.

## Needs human eyes

- The art terms for redistributing Gemini output (design/decisions/0004).
- Whether TOAST stays MIT or goes AGPL (the overview still lists it as open).
