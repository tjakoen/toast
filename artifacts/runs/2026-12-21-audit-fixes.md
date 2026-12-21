# Audit fixes, 2026-12-21

This is the implementation run that follows `artifacts/runs/2026-12-21-full-audit.md`. The
decision record is `design/decisions/0013-audit-response.md`.

## What changed

- **Fonts and vendor assets are local.** Copied the four Redaction woff2 files into
  `public/fonts/` and htmx 2.0.4, htmx-ext-ws 2.0.2 and the GRAIN styles into `public/vendor/`.
  All five pages load local files only; `toast.css` declares the local `@font-face` rules.
  Browser check against `wrangler dev`: `document.fonts.check("16px Redaction")` true,
  `document.fonts.check("16px \"Redaction 70\"")` true, zero jsdelivr URLs on the landing page.
  Screenshot: `artifacts/runs/2026-12-21-landing-font-check.png`.
- **Contrast.** Modal primary buttons use dark wood ink on matcha (was white, 2.02:1). Error
  chips use dark red on paper; host and phone error rules updated.
- **Focus and keyboard.** Phone dialogs move focus in, trap Tab and restore focus on close;
  picker groups are roving radio groups with arrow/Home/End keys; town map and help sheets trap
  Tab and restore focus. Arena pad shows under `@media (pointer: coarse), (any-pointer: coarse)`.
- **Reduced motion.** Arena particles, shake, flash and bell ring are off under reduced motion;
  town burst is off; room and room-kit CSS decorative animations stop under the preference.
- **Durable host election.** `electionDueAt` in `RoomState` is driven by the Durable Object
  alarm alongside the town vote. A handover starts a fresh grace window and keeps the host-away
  banner; a disconnect that gives a candidate a majority completes the handover. Host-vote
  frames are only sent while an election exists and cleared when it ends.
- **Crowd path.** Above 16 sockets joins coalesce into one full push 30 ms later; sends run in
  parallel with the host screen pushed first and soft flushes held while a full push is in
  flight; soft ticks slow to 160 ms past 60 sockets. Identical repeated errors collapse for two
  seconds while a different error still reaches the player.
- **Gameplay.** Seasonal decks now have 12 takes each. The final score screen names the winner
  or tie and the button says Back to town. The host can remove a disconnected seat in town or
  the lobby. Start buttons are disabled with an explanation until three players are in town.
  The answer counter counts online eligible players.
- **Assets and CI.** Deleted 29 unreferenced files from `public/art` (297 KB). Added cache
  headers for fonts, vendor and styles. Added `.github/workflows/ci.yml` for install, check,
  unit and live integration. Updated `tools/e2e-game.ts` and `tools/e2e-town.ts` for the changed
  button label and the seat-secret rejection path.
- Added tests for the new rules, screens, room behavior and local vendor files.

## Gates

`bun run check`:

```
$ tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.test.json && tsc --noEmit -p tsconfig.integration.json
```

`bun run test`:

```
$ bun test src
bun test v1.3.14 (0d9b296a)

 274 pass
 0 fail
 2631485 expect() calls
Ran 274 tests across 9 files. [4.05s]
```

`bun run test:integration`:

```
$ bun test tests/integration
bun test v1.3.14 (0d9b296a)

 13 pass
 0 fail
 33 expect() calls
Ran 13 tests across 1 file. [8.74s]
```

`bun run playtest` (rooms of 8, 30 and 60 at once):

```
$ bun run tools/playtest.ts
playtest on http://127.0.0.1:8797: rooms of 8, 30 and 60 players at the same time (the world is 2200x1500)

ok     8 players
       joinSeconds          0.1
       calmFramesPerSec     8.3
       calmKBPerSec         9
       spamFramesPerSec     9.4
       spamKBPerSec         10.6
       gameFramesPerSec     6.9
       gameKBPerSec         16.3
       maxFrameKB           3.2
       echoP50ms            98
       echoP95ms            129
       convergenceP50ms     17
       convergenceP95ms     52
       convergenceMaxMs     53
       harnessLagP95ms      6
       errorFragments       0
       online               8
       drops                0

ok     30 players
       joinSeconds          0.6
       calmFramesPerSec     9.2
       calmKBPerSec         31.3
       spamFramesPerSec     9.4
       spamKBPerSec         33.2
       gameFramesPerSec     8.1
       gameKBPerSec         39
       maxFrameKB           7.2
       echoP50ms            104
       echoP95ms            123
       convergenceP50ms     31
       convergenceP95ms     51
       convergenceMaxMs     61
       harnessLagP95ms      6
       errorFragments       22
       online               30
       drops                0

ok     60 players
       joinSeconds          0.6
       calmFramesPerSec     4.8
       calmKBPerSec         15.9
       spamFramesPerSec     5.2
       spamKBPerSec         18.8
       gameFramesPerSec     7.4
       gameKBPerSec         40.2
       maxFrameKB           9.6
       echoP50ms            175
       echoP95ms            206
       convergenceP50ms     37
       convergenceP95ms     81
       convergenceMaxMs     106
       harnessLagP95ms      5
       errorFragments       107
       online               60
       drops                0

Playtest passed in 44 s.
```

The passing run is saved in `artifacts/runs/2026-12-21-playtest-8-30-60.json`. The 150-player
stress test (`bun run playtest:crowd`) was not rerun in this run.

## Not done or not verified

- `bun run e2e:game` did not complete in this run. The machine load average was 150 to 180;
  browser actions timed out at different points across retries. The best run passed the full
  classic game, all join/refresh/stranger checks and the first three Split Decision rounds
  including the mid-game phone refresh, then timed out waiting for a vote button. Re-run it on
  a quieter machine.
- `bun run screens` and `bun run e2e:town` were not run for the same load reason. The visual
  changes have no town host/phone screenshot tour yet.
- A second playable game is not built. Only Hot Takes can be played; the town vote copy now
  says so and the start buttons are honest about the player minimum.
- Round timers and auto-advance are not implemented; the host still advances every phase.
- No full axe or screen-reader pass. Focus management and contrast were fixed at the named
  spots, not audited across every screen.
- Host and phone pages still carry inline styles; `room.css` duplicate declarations were
  consolidated at the host board but the inline page styles were not refactored.
- Storage still writes the room state on every join and vote; only the fan-out was coalesced.
