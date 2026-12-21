# Phase countdown and vote persistence, 2026-12-21

This run follows commit `983cf2b`. Decision record:
`design/decisions/0016-phase-countdown-and-vote-persistence.md`.

## What changed

- `hostStage` and `playerStage` carry `data-phase-ends` on the stage element; the timed phase
  deadline comes straight from `RoomState.phaseEndsAt`.
- `public/town/clock.js`, loaded on the host and phone pages, draws a fixed `#turn-clock`
  badge reading "Auto-advance in Ns" while a timed phase is running, using the server clock
  from `#town-state`. It hides during town, lobby and untimed Split Decision prompts.
- `saveVote` in rooms above 16 sockets coalesces persistence into one storage write 50 ms
  after a vote burst. Small rooms keep immediate storage writes.
- Added a fragment test that the stage carries the deadline and hides it when no timer exists.

## Gates

`bun run check`:

```
$ tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.test.json && tsc --noEmit -p tsconfig.integration.json
```

`bun run test`:

```
$ bun test src
bun test v1.3.14 (0d9b296a)

 289 pass
 0 fail
 2631696 expect() calls
Ran 289 tests across 9 files. [4.36s]
```

`bun run test:integration`:

```
$ bun test tests/integration
bun test v1.3.14 (0d9b296a)

 14 pass
 0 fail
 33 expect() calls
Ran 14 tests across 1 file. [10.72s]
```

`bun run playtest`:

```
Playtest passed in 44 s.
```

Rooms of 8, 30 and 60 all ok, 0 drops; 30 convergence p95 69 ms, 60 convergence p95 66 ms.

`bun run playtest:crowd` (150 players stress, expected to fail):

```
FAIL 150 players
       joinSeconds          1
       calmFramesPerSec     4
       calmKBPerSec         13.5
       spamFramesPerSec     4.2
       spamKBPerSec         15.3
       gameFramesPerSec     1.1
       gameKBPerSec         6.3
       maxFrameKB           16.4
       echoP50ms            189
       echoP95ms            2291
       convergenceP50ms     1694
       convergenceP95ms     3196
       convergenceMaxMs     4265
       harnessLagP95ms      5
       errorFragments       653
       online               147
       drops                3
       PROBLEM reconnects: Bot002 FAILED ... Bot006 FAILED ... Bot010 FAILED ...
       PROBLEM p95 time for every screen to follow a host move was 3196 ms
```

Repeated 150-player runs in this session ranged from 0.9 to 1.1 s for joins, 1.1 to 3.2 s for
convergence p95, and 1.0 to 2.3 s for echo p95, always with the same 3 flaky reconnect drops.
The local dev server was under a machine load average near 150 throughout.

## Not done

- Browser e2e and the screenshot tour were not rerun under the load.
- The three flaky reconnect drops in the 150-player stress run remain open.
- All-voted automatic advance is still not wired; the clock or the host button ends a phase.
