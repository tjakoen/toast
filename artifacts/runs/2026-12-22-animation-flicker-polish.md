# Animation and flicker polish, 2026-12-22

## What was fixed

- **Flashing seasonal art:** hidden seasonal layers used `loading="lazy"`, so showing a theme
  fetched and decoded its props after the town was already on screen. Every town image and CSS
  strip background is now eager and decoded before the loader clears, including hidden seasons
  and seasonal hats. A live check confirmed 232/232 scene images complete, 0 lazy, and 0 art
  requests after `stage.ready` while switching through all themes, Valentines, Easter, Halloween,
  Christmas and the base oven look.
- **Jittering flags and hangers:** seasonal flags and hanging props were trimmed per frame and
  centred in equal cells, moving the pole, bracket or stake sideways as the art changed width.
  They now paste top-left anchored and play as four-frame A,B,C,B loops (14 seasonal flag and hanger strips rebuilt), with
  each strip's own gentle 2.6-3.2s period in `assets/art/anim-frames.json`.
- **Swing direction:** the old scene rotated the planted A-frame while stepping between three
  seat frames with different hook spacing. The swing is now the static painted A-frame plus one
  registered centre-seat layer, scaled to the frame's hooks and swaying smoothly in a CSS pendulum
  around the hook midpoint from `assets/art/swing-anchor.json`. The A-frame stays planted and the
  seat swings right then left instead of snapping. Evidence:
  `artifacts/runs/2026-12-22-animation-polish/swing-montage.png`.
- **Fountain flashing:** the 4-frame fountain was cut from an auto-trimmed sheet and split into
  uneven cells, so the basin jumped sideways and changed size every frame, and the grey key ate
  holes through the blue water. It is now cut on the source's fixed 500px column grid with one
  shared crop and a warm-grey key that restores enclosed water; frame 4 plays on a slower 3.2s
  loop. Evidence: `artifacts/runs/2026-12-22-animation-polish/fountain-montage.png`.
- **Ducks and ripples:** ducks use a smooth four-frame A,B,C,B loop; both pond ripples are trimmed
  and centred on the same point so the pond ring expands instead of hopping.
- **Avatar and room flashes:** new toasts start hidden (fixing a `cssText` overwrite that made a
  freshly spawned avatar visible before its art decoded) and stay hidden while a seasonal hat or
  avatar replaces itself, with only the latest dress call allowed to reveal it. The room kit now
  preloads and decodes all five backdrops, themed wall sprites, floor props, clips, items and the
  board before revealing the room or swapping its theme, and `setTheme` no longer reassigns the
  same source.
- **Theme groups and assets:** each season is generated as one self-contained
  `<div class="season <full-theme>">` group; stale `lantern-strip` and `sign-strip` metadata for
  missing files were removed, and `swing-seat-strip.webp` was replaced by `swing-seat.webp`.
  Decision record: `design/decisions/0027-town-animation-and-asset-loading-polish.md`.

## Verification

- `bun run check`: clean
- `bun run test`:

```
 351 pass
 0 fail
 2502861 expect() calls
Ran 351 tests across 10 files. [4.90s]
```

- `bun run test:integration`:

```
 15 pass
 0 fail
 34 expect() calls
Ran 15 tests across 1 file. [9.25s]
```

- `bun run screens`: `44 screens, 0 findings` (gallery refreshed at
  `artifacts/runs/2026-12-22-status/gallery.html`)
- `bun run a11y`: `Accessibility audit passed.`
- `bun run e2e:town`: passed, room FGQF, including "the room painted: backdrop, wall, board and
  furniture are all loaded" and no page errors
- `bun run e2e:counter`, `e2e:game`, `e2e:trivia`, `e2e:estimate`: all passed
- `bun run playtest`: passed in 43 s (rooms of 8/30/60, 0 drops)
- Playwright live check: all five themes switched with 232 images, 0 broken, 0 lazy, and no
  `/art/` or `/rooms/` requests after the town was ready; the swing seat's computed transform
  alternated smoothly while the A-frame stayed still; every flag and fountain kept a fixed
  bounding box while its background frames advanced.

## Not done

- `bun run art:check` was not run because this Mac's Python still lacks NumPy; it is a pre-existing
  local dependency gap and no `asset-check.py` changes were made.
- `bun run playtest:crowd` (150 players) was not rerun; no room rules or protocol changed in this
  pass and the regular 8/30/60 playtest passed with 0 drops.
