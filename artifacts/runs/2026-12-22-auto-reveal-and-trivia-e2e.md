# Auto-reveal and the Trivia browser check, 2026-12-22

This run follows commit `faa32f3`. Decision record:
`design/decisions/0020-auto-reveal-and-trivia-e2e.md`.

## What changed

- Added `RoomState.autoReveal` (off by default), `allAnswered`, `setAutoReveal` and
  `autoReveal` in `src/room-state.ts`; `set_auto_reveal` over the socket; an `autoForm`
  On/Off select in the Hot Takes and Trivia host lobbies.
- The last eligible Hot Takes vote or Trivia answer reveals at once when auto-reveal is on,
  including when the host turns it on after everyone has voted. Split Decision does not count
  the author as eligible.
- Added `tools/e2e-trivia.ts` and the `bun run e2e:trivia` script; updated `CLAUDE.md` and
  `docs/testing.md`.
- Added rule, screen and socket tests for auto-reveal.

## Gates

`bun run check`: clean.

`bun run test`:

```
$ bun test src
bun test v1.3.14 (0d9b296a)

 293 pass
 0 fail
 2631719 expect() calls
Ran 293 tests across 9 files. [4.44s]
```

`bun run test:integration`: 14 pass, 0 fail, 33 expect calls.

`bun run a11y`: all ten audited screens pass with zero violations.

`bun run e2e:trivia`:

```
ok host and 2 phones joined room SWXX
ok auto-advance defaults on in the Trivia lobby
ok the phase clock stays hidden in the lobby
ok the host sets the question count in the lobby
ok the phase clock counts down on the host board
ok the reveal marks the correct option on the host and phones
ok three Trivia questions finish and everyone lands back in town
ok the phase clock hides back in town
ok no page errors (none)
E2E Trivia passed: room SWXX
```

`bun run playtest`: passed in 44 s, rooms of 8, 30 and 60, 0 drops.

`bun run playtest:crowd`: passed at 150 players in 46 s, 0 drops, convergence p95 127 ms,
echo p95 228 ms.

Earlier browser gates from commit `faa32f3` remain green and the code paths they cover were
not changed except the extra lobby select and the optional auto-reveal branch.
