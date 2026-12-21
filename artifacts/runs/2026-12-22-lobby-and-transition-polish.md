# Lobby, transition and board polish, 2026-12-22

Second polish pass after the fire and counter fix.

## What changed

- **Town-to-room transition.** While the town camera walks through the door, the room scene,
  arena, game stage and join card are hidden (`body.leaving-town`), so the lobby no longer
  flashes over the town. The town fragment now carries `data-game`, so a host-picked Trivia
  game announces "Trivia!" instead of defaulting to Hot Takes.
- **Host lobby layout.** The lobby is a compact two-column chalk layout: settings on the left,
  the roster on the right, with smaller labels, controls, roster rows and a shorter ready line
  (`3 players ready · room CODE`). The extra reveal-when-all-voted switch now sits in a wrapped
  controls row instead of adding a full line.
- **Board fitting.** The host board's fit-to-slate step now runs again when the arena state
  arrives, when images load, when fonts are ready and shortly after a swap, instead of only
  once before the seat avatars load.
- **Readability.** Host Trivia options are larger (1.35 rem); the phone arena station chip
  ("E · ring the bell") sits higher so it clears the toast name labels.
- **Phase clocks.** Retuned to 60 s prompt, 90 s answer, 30 s reveal and 60 s score, recorded in
  decision 0015 and 0019, so a slow group or a screenshot run has room before the clock advances.

## Gates

- `bun run check`: clean
- `bun run test`: 294 pass, 0 fail
- `bun run a11y`: all ten audited screens pass
- `bun run screens`: 33 screens, 0 findings
- `bun run e2e:trivia`: passed
