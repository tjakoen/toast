# Audit remediation, 2026-12-22

Follows `artifacts/runs/2026-12-22-full-audit.md`. Decision record:
`design/decisions/0021-full-audit-remediation.md`.

## Fixed findings

- **High 1, solo Library vote:** `finishTown` falls back to Hot Takes when the winner cannot
  start and closes to town when nobody is online; the alarm clears a failed close deadline.
  Covered by rules tests.
- **High 2, legacy seats:** existing seats always require their stored secret; secretless legacy
  seats are locked. Helpers, bots and live-socket tests send seat secrets. Covered by tests.
- **High 3, host election deadlock:** elections expire after 45 s and re-arm after grace, the
  grace deadline keeps the earliest time, dialog has a Not now dismiss action remembered by
  `since`, and full pushes always carry the vote fragment so a fresh Durable Object clears stale
  dialogs. Covered by rules and room tests.
- **Clock oscillation:** `clock.js` only reads a new `data-now`; e2e checks monotonic countdown.
- **Disconnects:** all remaining screens update on a disconnect, and a disconnect re-evaluates
  auto-reveal. Covered by a room test.
- **Arena:** stun expires locally after 800 ms; empty-handed station use is sent to the server;
  painted jam and butter sprites replace emoji items and pad icons.
- **Town controls and start checks:** town shows the compact offline-seat roster with Remove;
  Split and Trivia count online seats. Covered by rules tests.
- **Drafts, focus and keyboard:** `swap.js` preserves Split Decision drafts and focus across OOB
  swaps; first-time Escape keeps the join form; Space/arrow handlers ignore focused controls and
  open town sheets.
- **Legacy storage:** `resumeTimers` gives an old timed phase a deadline; keyless rooms start
  host elections on a phone connection; old elections hydrate an `endsAt`.
- **Map, catalogue and docs:** no ring overlaps a footprint (tested); Trivia catalogue matches
  the shipped deck and host reveal states the correct answer; Two Truths marked unplaced;
  `docs/games.md` and `docs/HANDOFF.md` updated.
- **Tooling:** `screens` fails on findings/console errors and reads visible text only; `a11y`
  fails on page errors; `e2e:town` exits 0; CI runs browser, accessibility and playtest gates.
- **Runtime safety:** failed deferred crowd writes retry; town and arena scene load failures
  show a readable message.

## Gates

- `bun run check`: clean
- `bun run test`: 303 pass, 0 fail, 2621914 expect calls, 9 files
- `bun run test:integration`: 14 pass, 0 fail
- `bun run e2e:counter`: passed, 20 phones
- `bun run e2e:game`: passed
- `bun run e2e:trivia`: passed, including monotonic countdown check
- `bun run e2e:town`: passed, exit 0
- `bun run a11y`: all 10 screens pass
- `bun run screens`: 33 screens, 0 findings, strict console/error checks
- `bun run playtest`: passed in 44 s, 0 drops
- `bun run playtest:crowd`: passed at 150 players in 46 s, 0 drops, convergence p95 147 ms
  before the final disconnect-push tweak; the gate was re-verified after the final code changes
  for town, a11y and unit/integration tests.
