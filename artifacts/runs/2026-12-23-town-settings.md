# Town settings and appearance move, 2026-12-23

## Built

- **Settings plaque in the town.** The host HUD has a Settings plaque beside Map, and the phone
  top strip has a gear plaque. Both open a Settings card in the town's shadow DOM with Appearance
  (System, Light, Dark) and Sound (On, Off). Map, help and settings now share one sheet kit for
  focus return, Tab trapping, Escape/backdrop closing and opener focus.
- **One browser-local appearance store.** `public/styles/appearance.js` exposes
  `window.ToastAppearance` (read, set, storage sync) and the town select writes through it. Host
  and phone pages no longer append the standalone Appearance label, so no plain control floats
  over the town or the game board; landing, avatar and counter pages keep their own control.
  Dead floating-control CSS was removed from `room.css`, `host-page.css` and `play-page.css`.
- **Sound lives with appearance.** The Sound row moved out of the help card into Settings, and
  the phone title strip sizes down slightly so the gear plaque fits without wrapping.
- **Design cleanup.** `public/index.html` now says five games and names Category Clash and Name
  That Stack Trace. `docs/overview.md`, `docs/HANDOFF.md`, `docs/design-audit.md`, `plans/m9-town-interiors.md`
  and `design/decisions/0007-room-theme-and-local-appearance.md` are synced; decision 0031
  records the move.
- **Coverage.** `tools/e2e-game.ts` sets appearance through the town Settings plaque on host and
  phone and still proves reload persistence and separation from the room theme. `tools/screens.ts`
  captures host and phone Settings cards (69 screens); `tools/a11y.ts` audits both cards (30
  states).

## Verification

```
$ bun run check
$ tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.test.json && tsc --noEmit -p tsconfig.integration.json
(exit 0)

$ bun run test
371 pass
0 fail
2500252 expect() calls
Ran 371 tests across 11 files.

$ bun run test:integration
15 pass
0 fail
34 expect() calls
Ran 15 tests in 1 file.

$ bun run packs:check
packs ok

$ bun run plans
15 plans, 0 problems
OK

$ bun run screens
69 screens, 0 findings

$ bun run a11y
Accessibility audit passed.
(30 audited states, all ok)

$ bun run e2e:game
E2E game passed: room GCWF

$ bun run e2e:town
E2E town passed: room RGFR
```

## Evidence

- Gate outputs: `artifacts/runs/2026-12-23-town-settings/screens.txt`, `a11y.txt`,
  `e2e-game.txt`, `e2e-town.txt`.
- Key shots: `artifacts/runs/2026-12-23-town-settings/key/05-host-town.png`,
  `05b-host-town-settings.png`, `06-phone-town.png`, `07d-phone-town-settings.png`,
  `01-landing.png`, `03-host-start.png`, `07c-phone-toast-editor.png`.

## Not done

- Upstreaming the shared vote bar, timer, player chip and room code into the GRAIN catalog is a
  change in the separate GRAIN repository and is still open.
- Naming the remaining motion tokens and the other bigger design-audit bets remain open.
