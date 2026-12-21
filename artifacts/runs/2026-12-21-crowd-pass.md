# Crowd pass, 2026-12-21

This run follows commit `c74cb79`. Decision record:
`design/decisions/0018-client-crowd-throttle.md`.

## What changed

- Phones throttle position sends as the room grows: 180 ms above 60 online players and 260 ms
  above 100, in both the town and the arena. The arena fragment carries `data-total`.
- Playtest bots match the real phone throttle; the hog bot still spams at full rate.
- In rooms above 16 sockets a join pushes only to the host and joining player, a disconnect
  pushes only to host screens, and a play socket gets no unseated initial view before joining.
- Updated `docs/testing.md` to reflect that the 150-player stress run now passes locally.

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
Ran 289 tests across 9 files. [4.54s]
```

`bun run test:integration`:

```
$ bun test tests/integration
bun test v1.3.14 (0d9b296a)

 14 pass
 0 fail
 33 expect() calls
Ran 14 tests across 1 file. [9.36s]
```

`bun run a11y`:

```
Accessibility audit passed.
```

`bun run playtest`:

```
Playtest passed in 44 s.
```

`bun run playtest:crowd`:

```
$ SIZES=150 bun run tools/playtest.ts
playtest on http://127.0.0.1:8797: rooms of 150 players at the same time (the world is 2200x1500)

ok   150 players
       joinSeconds          1
       calmFramesPerSec     3.2
       calmKBPerSec         10.4
       spamFramesPerSec     3.8
       spamKBPerSec         13
       gameFramesPerSec     3.5
       gameKBPerSec         20.8
       maxFrameKB           16.1
       echoP50ms            205
       echoP95ms            226
       convergenceP50ms     87
       convergenceP95ms     152
       convergenceMaxMs     217
       harnessLagP95ms      7
       errorFragments       271
       online               150
       drops                0

Playtest passed in 47 s.
```

The passing JSON is `artifacts/runs/2026-12-21-playtest-150.json`; the gate JSON is
`artifacts/runs/2026-12-21-playtest-8-30-60.json`.

## Not done

- Browser e2e (`e2e:game`, `e2e:town`, `e2e:counter`) and the screenshot tour were not rerun;
  the machine load average remained near 160.
- All-voted automatic advance is still not wired.
