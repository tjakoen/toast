# M10 step 1: remove the import cycles

Date: 2026-12-29. Plan: plans/m10-harden-the-vibe-code.md.

## What changed

- New leaf file src/state-types.ts holds the game ids, constants, the town map data and every state
  shape. room-state.ts re-exports it, so existing imports still work.
- helpers.ts, game-state.ts, rooms.ts, game-module.ts, the modules and the views now import from the
  leaf. GameView moved into src/views/shared.ts, and PLAYABLE is read from modules/index.ts.
- New src/imports.test.ts fails on any import cycle, on a leaf that imports rules, on the rules
  importing the room, worker, fragments or views, and on a module or view importing room-state.ts.

## Result

Before: 15 import cycles, all type-only (zero runtime cycles). After: zero.

Gates: bun run check clean, bun run test 375 pass 0 fail (371 before plus 4 new), bun run
test:integration 15 pass, bun run plans 17 plans 0 problems.

## Not done

The browser e2e scripts were not run for this change. The change moves declarations and imports only.
Step 2 (the per-game wrappers in room-state.ts) is next.
