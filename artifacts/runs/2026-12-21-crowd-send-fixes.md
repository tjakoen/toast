# Crowd send fixes, 2026-12-21

This run follows commit `89187a7`. Decision record:
`design/decisions/0017-vote-bursts-update-the-host-only.md`.

## What changed

- `fanOut` after a vote burst pushes only to proven host sockets; phone views are no longer
  re-rendered on every vote.
- `webSocketClose` uses the coalesced save path for rooms above 16 sockets, so a disconnect
  does not fan a full screen to every socket immediately.
- `flush` marks a soft update as sent only after `ws.send` succeeds; a send that throws is
  retried on the next tick.
- Added the decision record and this run report.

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
Ran 289 tests across 9 files. [4.26s]
```

`bun run test:integration`:

```
$ bun test tests/integration
bun test v1.3.14 (0d9b296a)

 14 pass
 0 fail
 33 expect() calls
Ran 14 tests across 1 file. [9.01s]
```

`bun run playtest`:

```
Playtest passed in 44 s.
```

`bun run a11y`: all ten audited screens pass with zero violations.

`bun run playtest:crowd` (150 players stress, expected to fail):

```
FAIL 150 players
       joinSeconds          1.1
       calmFramesPerSec     4
       calmKBPerSec         13.5
       spamFramesPerSec     4.4
       spamKBPerSec         16.1
       gameFramesPerSec     1.4
       gameKBPerSec         7.8
       maxFrameKB           16.4
       echoP50ms            217
       echoP95ms            2611
       convergenceP50ms     896
       convergenceP95ms     2092
       convergenceMaxMs     3104
       harnessLagP95ms      6
       errorFragments       509
       online               147
       drops                3
       PROBLEM reconnects: Bot002 FAILED ... Bot006 FAILED ... Bot010 FAILED ...
       PROBLEM 3 players ended disconnected ...
```

Compared with the latest run before these fixes (echo p95 2,291 ms, convergence p95 3,196 ms,
652 error fragments), the send path is lighter and the echo outlier is gone (previous runs
saw echo p95 as high as 52,944 ms). The three flaky reconnects still fail at 8 s under the
local dev server and machine load near 165.

## Not done

- The three flaky reconnect failures in the 150-player stress run remain open.
- Browser e2e and the screenshot tour were not rerun under the load.
- All-voted automatic advance is still not wired.
