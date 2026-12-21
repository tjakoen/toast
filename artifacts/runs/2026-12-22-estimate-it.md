# Estimate It, the third playable game, 2026-12-22

Decision record: `design/decisions/0022-estimate-it-is-the-third-playable-game.md`.

## What changed

- `src/estimate.ts`: 12-question numeric deck with answers and units.
- `src/room-state.ts`: Estimate It state and rules, closest-guess scoring with ties, online
  start checks, timer/auto-reveal/auto-advance integration and town vote launch.
- `src/room.ts`: `start_estimate`, `set_estimate`, `estimate_submit` messages and `advance`
  routing.
- `src/fragments.ts` and styles: host lobby, question, guessing count, reveal with ranked
  estimates, scores; phone ready, numeric estimate form, result and score screens; town button
  and Windmill copy.
- `src/games.ts`, `docs/games.md`, `tools/town/gen.py` and the generated town scene: Estimate
  It is playable in the Windmill and its catalogue entry matches the shipped game.
- `tools/e2e-estimate.ts`, `bun run e2e:estimate`, CI and docs updated; screen tour now covers
  Estimate It and has 41 screens.
- Tests added for rules, screens, socket flow and live integration.

## Gates

- `bun run check`: clean
- `bun run test`: 311 pass, 0 fail, 2622030 expect calls
- `bun run test:integration`: 14 pass, 0 fail
- `bun run e2e:counter`: passed
- `bun run e2e:game`: passed
- `bun run e2e:trivia`: passed
- `bun run e2e:estimate`: passed
- `bun run e2e:town`: passed
- `bun run a11y`: all 10 audited screens pass
- `bun run screens`: 41 screens, 0 findings
- `bun run playtest`: passed in 44 s, 0 drops
- `bun run playtest:crowd`: passed at 150 players in 46 s, 0 drops, convergence p95 154 ms
