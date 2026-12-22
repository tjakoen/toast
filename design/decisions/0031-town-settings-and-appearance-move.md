---
id: 0031
status: accepted
---
# Town Settings plaque: appearance and sound live in the town

## Context
Appearance was a plain browser-local select appended to every page, and the host and phone pages
hid it while the room was in Toast Town. That left no way to change appearance from inside the
town, while the plan for town interiors asked for settings to sit on an object in the town rather
than as a floating control over it. The phone help card already carried the only sound switch,
and the map, help and settings cards each needed the same modal focus trap.

## Decision
- Add a Settings plaque to both town HUDs: a labelled brass plaque beside Map on the host screen
  and a compact gear plaque in the phone top strip. It opens a Settings card inside the town's
  shadow root with **Appearance** (System, Light, Dark) and **Sound** (On, Off).
- Move the browser-local preference into `window.ToastAppearance`, with read, set and storage
  sync, so the town sheet, standalone pages and reloads all read the same saved choice. The town
  keeps following `data-color-scheme` through its existing dark observer.
- Stop appending the standalone Appearance label on host and phone pages (pages that contain
  `#town`); those pages set appearance from the town Settings plaque. Landing, avatar and counter
  pages keep the standalone control because they have no town. Remove the dead floating-control
  rules from host, play and room styles.
- Put map, help and settings onto one shadow-DOM sheet kit that owns focus return, Tab trapping,
  Escape/backdrop closing and opener focus. Remove the Sound row from the help card so Sound lives
  only in Settings.
- Sync the hub copy to all five playable games and update the overview, handoff, design audit and
  M9 plan item. The phone top strip leaves room for the gear plaque without wrapping the title.

## Consequences
No plain Appearance control floats over Toast Town, and every device can change appearance or
sound from the town itself. `tools/e2e-game.ts` sets appearance through the town Settings sheet
on host and phone and still proves the preference survives reload and stays separate from the room
theme. The screen tour adds host and phone Settings shots (69 screens, 0 findings) and axe audits
both Settings cards (30 states, no violations). Upstreaming shared vote bar, timer, player chip
and room code components into the GRAIN catalog remains a separate repository change, as does
naming the remaining motion tokens.
