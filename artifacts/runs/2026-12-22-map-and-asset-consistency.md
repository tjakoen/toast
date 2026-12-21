# Map and asset consistency, 2026-12-22

A pass on the existing art and town map rather than making new buildings yet.

## Asset answer

No new building art is needed for the two playable games. The painted town has a building and a
vote circle for every placed game (12 buildings, 13 placed catalog entries, with Gossip Café
shared by Who Said It and Two Truths). The next real art asks are the three unplaced games
(Name That Stack Trace, Commit Message Roulette, Coding Race), a decision on how a shared
building splits its vote between two games, and painted sprites for the arena items that are
still emoji.

## What changed

- **Consistent map circles.** Every town vote ring is now the same 110 by 60 world-unit
  ellipse in `src/town-map.json`, so every building's circle reads as the same control at any
  zoom instead of twelve different sizes.
- **Readable ring labels at every zoom.** The town's vote labels scale inversely with the
  camera zoom (`13px / var(--zoom)`) so they stay the same readable size when the host views
  the whole map or a phone follows its toast. The redundant "soon" suffix is hidden visually;
  unavailable rings stay dimmed and the phone map sheet still marks them Soon. The Gossip Café
  ring title is back to its clean "Who Said It" label.
- **Whole map fits the host frame.** The host camera now fits the full town extent including
  vote labels, reserves the HUD and control tray, and caps its framing zoom at fit x 1.1, so
  labels are no longer clipped at the screen edges or hidden under the host plaque.
- **Missing building signs.** Market Scales (the stall) and Cellar Door (the cellar hatch) now
  draw the same painted-sign overlay as every other building.
- **Current minimap.** Replaced the old static `public/art/minimap.webp` (which showed stale
  "Hot Takes · Leading 5 of 12" text) with a clean 360 by 203 render of the current town scene
  from the live town, with HUD and panels hidden.
- **Pruned dead art.** Deleted 18 unreferenced files from `public/art` (1.29 MB), including the
  old apron strips, room prototype sprites, old snow caps and web corner pieces. Files still
  listed in `assets/art/used-in-town.json` were kept so the manifest check stays honest.
- **Refresh.** Regenerated the town scene and the 33-screen tour.

## Gates

- `bun run check`: clean
- `bun run test`: 294 pass, 0 fail
- `bun run a11y`: all 10 audited screens pass
- `bun run screens`: 33 screens, 0 findings
