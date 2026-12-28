# M10 step 2: collapse the per-game wrappers

Date: 2026-12-29. Plan: plans/m10-harden-the-vibe-code.md.

## What changed

- The 35 per-game exports (start, configure, advance and answer for each of five games, plus the
  score and round-range re-exports) left src/room-state.ts. Production never called them: room.ts
  already used startGame, configureGame, advanceGame and actGame.
- They moved to src/test-games.ts for the tests, with start now routed through startGame. Five test
  files changed their import lines only.
- src/imports.test.ts gained a rule that no production file imports src/test-games.ts.

## Result

room-state.ts: 869 lines before step 1, 449 now. Gates: bun run check clean, bun run test 376 pass
0 fail, bun run test:integration 15 pass.

## Not done

RoomState still has named fields for Hot Takes, Trivia and Estimate beside the generic gameStates
record, so adding a sixth game may still touch src/state-types.ts. That was not proven either way.
Browser e2e scripts were not run.
