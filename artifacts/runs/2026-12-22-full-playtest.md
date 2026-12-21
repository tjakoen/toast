# Full playtest, 2026-12-22

Run after Estimate It landed (`7439066`). Every gate below ran fresh in sequence.

## Gates

- `bun run check`: clean
- `bun run test`: 311 pass, 0 fail, 2622030 expect calls, 9 files, 4.84 s
- `bun run test:integration`: 14 pass, 0 fail, 33 expect calls, 9.50 s
- `bun run e2e:counter`: passed, 20 phones
- `bun run e2e:game`: passed, classic and Split Decision including refreshes and rejected actions
- `bun run e2e:trivia`: passed, three questions, monotonic countdown, return to town
- `bun run e2e:estimate`: passed, three guess questions, ranked reveal, return to town
- `bun run e2e:town`: passed, walking, voting, game, arena, back to town
- `bun run a11y`: all 10 audited screens pass with zero violations
- `bun run screens`: 41 screens, 0 findings
- `bun run playtest`: passed in 44 s, rooms of 8, 30 and 60, 0 drops; 60 p95 convergence 53 ms
- `bun run playtest:crowd`: passed at 150 players in 46 s, 0 drops, join 0.8 s,
  convergence p95 127 ms, echo p95 277 ms, 247 expected error fragments

## Visual tour

All 41 screens are in `artifacts/runs/2026-12-21-status/` and collected in its `gallery.html`,
including the Estimate It lobby, question, phone guess, reveal, phone reveal and final scores.
