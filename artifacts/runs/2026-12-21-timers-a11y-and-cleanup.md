# Phase timers, auto-advance, axe pass and cleanup, 2026-12-21

This run continues from the audit fixes and the Trivia game. Decision record:
`design/decisions/0015-phase-timers-and-the-axe-pass.md`.

## What changed

- **Phase timers and auto-advance.** `RoomState.phaseEndsAt` and `autoAdvance` (on by default)
  drive the same storage alarm as the town vote and host election. `autoAdvance`, `setAutoAdvance`
  and the shared `stepHotTakes` / `stepTrivia` transitions keep the rules pure. Hot Takes and
  Trivia advance prompt in 30 s, answer in 45 s, reveal in 20 s and score in 20 s; Split
  Decision's prompt waits for the author and has no timer. The host lobby has an Auto-advance
  On/Off select (`set_auto`), and host clicks still advance early.
- **Accessibility pass.** Added `bun run a11y` using axe-core and Playwright over landing, avatar
  builder, host and phone entry, town, Trivia lobby, question and phone answer screens. Fixed
  the avatar label contrast, the town HUD accessible-name mismatches, added the labelled arena
  region, added `sr-only` level-one headings to host and play, and let the phone join modal
  settle before measuring contrast. All ten audited screens pass with zero violations.
- **Page styles moved out of HTML.** Extracted the inline style blocks from `public/host.html`
  and `public/play.html` into `public/styles/host-page.css` and `public/styles/play-page.css`
  in the same cascade position.
- **Docs and CI-adjacent tooling.** Updated `CLAUDE.md`, `docs/testing.md`, `docs/HANDOFF.md`,
  added `axe-core` as a dev dependency, and updated `package.json` with the `a11y` script.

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
 2631693 expect() calls
Ran 289 tests across 9 files. [4.18s]
```

`bun run test:integration`:

```
$ bun test tests/integration
bun test v1.3.14 (0d9b296a)

 14 pass
 0 fail
 33 expect() calls
Ran 14 tests across 1 file. [8.98s]
```

`bun run a11y`:

```
$ bun run tools/a11y.ts
ok   landing: no violations
ok   avatar builder: no violations
ok   host start: no violations
ok   phone join: no violations
ok   host town: no violations
ok   phone town: no violations
ok   host Trivia lobby: no violations
ok   phone Trivia lobby: no violations
ok   host Trivia question: no violations
ok   phone Trivia answers: no violations

Accessibility audit passed.
```

`bun run playtest`:

```
Playtest passed in 44 s.
```

Rooms of 8, 30 and 60: all ok, 0 drops; 30 p95 convergence 48 ms, 60 p95 convergence 66 ms.

`bun run playtest:crowd` (150 players stress, expected to fail):

```
FAIL 150 players
       joinSeconds          0.9
       calmFramesPerSec     4
       calmKBPerSec         13.4
       spamFramesPerSec     4.4
       spamKBPerSec         16.1
       gameFramesPerSec     2.2
       gameKBPerSec         12.3
       maxFrameKB           16.5
       echoP50ms            270
       echoP95ms            974
       convergenceP50ms     652
       convergenceP95ms     1120
       convergenceMaxMs     1123
       harnessLagP95ms      6
       errorFragments       633
       online               147
       drops                3
       PROBLEM reconnects: Bot002 FAILED ... the socket did not open in 8 s ...
       PROBLEM 3 players ended disconnected ...
```

Compared with the audit baseline (`joinSeconds` 38.5, convergence p95 3,557 ms, echo p95
47,564 ms, 6,336 error fragments), joins dropped to 0.9 s, convergence to 1.12 s and error
fragments to 633. Three flaky reconnects still fail in the crowded local dev server.

## Not done or not verified

- Automatic advance when every eligible player has voted is not wired; only the host button or
  the phase clock ends a phase.
- Phase timers are not shown as a countdown on the screens yet.
- Browser e2e (`e2e:game`, `e2e:town`, `e2e:counter`) and visual screenshots were not rerun; the
  machine load average stayed near 150 and Playwright runs timed out earlier.
- Per-vote storage batching remains open; the room state is still written on each join and vote.
- The 150-player stress run still loses the three flaky reconnects, though the other numbers
  improved substantially.
