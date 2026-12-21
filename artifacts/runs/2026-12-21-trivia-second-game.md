# Trivia, the second playable game, 2026-12-21

This run follows the audit-fix commit and pushes the first suggestion that was still open: a
real second choice for the town vote. Decision record: `design/decisions/0014-trivia-is-the-second-playable-game.md`.

## What changed

- `src/trivia.ts`: bundled 15-question, four-option Trivia deck with a correct answer index.
- `src/room-state.ts`: `TriviaGame`, `TriviaResult`, `startTrivia`, `configureTrivia`,
  `advanceTrivia`, `answerTrivia` and `scoreTrivia`; `PLAYABLE` is now `hot-takes` and
  `trivia`; the town vote launches Trivia when The Library leads; `configureTrivia` sets 3 to
  12 questions; successive games rotate the deck without repeating inside a game.
- `src/room.ts`: `start_trivia`, `set_trivia`, `trivia_answer` messages, the shared `advance`
  and `set_game` paths route by the current game, and answer bursts use the existing vote
  batcher.
- `src/fragments.ts` and `public/styles/room.css`: host lobby setup, question and option
  board, live answer count, reveal with counts and the correct option, scores; phone ready
  screen, four answer buttons with changeable selection, result and score screens; the town
  host screen offers Start Trivia and names both playable circles.
- `src/games.ts` and `docs/games.md`: Trivia is playable; the generated doc was refreshed.
- `tools/town/gen.py` and `public/town/town-scene.html`: both playable circles are in the
  scene metadata and The Library is no longer marked soon.
- `plans/m2-answer-games.md`: records the bundled-deck Trivia step.
- Tests added in `src/room-state.test.ts`, `src/fragments.test.ts`, `src/room.test.ts`,
  `src/assets.test.ts` and `tests/integration/live.test.ts`.

## Gates

`bun run check`:

```
$ tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.test.json && tsc --noEmit -p tsconfig.integration.json
```

`bun run test`:

```
$ bun test src
bun test v1.3.14 (0d9b296a)

 284 pass
 0 fail
 2631650 expect() calls
Ran 284 tests across 9 files. [4.39s]
```

`bun run test:integration`:

```
$ bun test tests/integration
bun test v1.3.14 (0d9b296a)

 14 pass
 0 fail
 33 expect() calls
Ran 14 tests across 1 file. [9.35s]
```

`bun run playtest`:

```
Playtest passed in 44 s.
```

Rooms of 8, 30 and 60: 0 drops; 30 and 60 convergence p95 69 ms; 8, 30 and 60 all ok.
The passing JSON is `artifacts/runs/2026-12-21-playtest-8-30-60.json`.

## Not done or not verified

- Browser e2e for Trivia was not added or run. The machine load average stayed near 150, so
  even the existing `bun run e2e:game` could not finish reliably.
- Round timers and auto-advance, a full axe pass, the host/phone inline style refactor and
  per-vote storage batching remain open.
- The 150-player crowd stress were not rerun after the Trivia changes.
- Trivia has no MILL content pack format, team/heat lineups or speed bonus yet.
