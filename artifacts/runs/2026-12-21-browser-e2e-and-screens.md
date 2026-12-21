# Browser e2e, screens and timer pacing, 2026-12-21

This run follows commit `a9a1315`. Decision record:
`design/decisions/0019-browser-e2e-screens-and-timer-pacing.md`.

## What changed

- Retuned phase clocks to prompt 45 s, answer 90 s, reveal 30 s, score 30 s; updated decision 0015.
- Crowd join and disconnect pushes now also include counter screens, so the counter page keeps
  updating its roster and count when many pages connect.
- `e2e:town` opens the town map from the minimap button (the old jump button was already gone).
- Raised browser tool default timeouts for loaded machines in `e2e-game.ts`, `e2e-town.ts` and
  `screens.ts`.

## Gates

`bun run check`: clean.

`bun run test`: 289 pass, 0 fail, 2631696 expect calls, 9 files.

`bun run test:integration`: 14 pass, 0 fail, 33 expect calls.

`bun run a11y`: all ten audited screens pass with zero violations.

`bun run e2e:game`:

```
ok the host invite opens the current room on a phone
...
ok no page errors (none)
E2E game passed: room MVSG
```

`bun run e2e:town`:

```
ok warmed 128 files
...
ok after the last round everyone is back in town
ok Ben was put back on the plaza (1069, 1050)
ok no page errors
E2E town passed: room WBTK
```

`bun run e2e:counter`:

```
ok 20 pages loaded at /counter.html?code=SWHC
...
ok a reloaded page receives the current counter on connect
ok no page errors (none)
E2E counter passed: 20 phones, room SWHC
```

`bun run screens`:

```
25 screens, 0 findings
```

The 25 screenshots and `findings.json` are in `artifacts/runs/2026-12-21-status/`.

`bun run playtest`: passed in 44 s, rooms of 8, 30 and 60, 0 drops.

`bun run playtest:crowd`:

```
ok   150 players
       joinSeconds          0.9
       calmFramesPerSec     3.2
       calmKBPerSec         10.4
       spamFramesPerSec     3.9
       spamKBPerSec         13.7
       gameFramesPerSec     3.3
       gameKBPerSec         20.4
       maxFrameKB           16
       echoP50ms            208
       echoP95ms            251
       convergenceP50ms     83
       convergenceP95ms     132
       convergenceMaxMs     170
       harnessLagP95ms      6
       errorFragments       141
       online               150
       drops                0

Playtest passed in 46 s.
```

## Not done

- All-voted automatic advance is still not wired; the phase clock and host button handle it.
- Browser e2e for Trivia is not a separate script; the a11y audit drives Trivia lobby, question
  and answer screens, and the pure/socket tests cover Trivia's rules.
