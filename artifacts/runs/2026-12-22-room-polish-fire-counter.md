# Room polish: fire and counters, 2026-12-22

Visual polish from the owner's review of the game screen: the oven fire was floating high in
the arch and the counter modules overlapped each other with mismatched heights.

## What changed

- `public/rooms/bakery/room.json`:
  - Fire clip moved from y 43% to y 56% so the logs rest on the stone ledge inside the oven
    arch instead of floating in the middle of the opening and spilling over the bricks.
  - Oven glow moved from y 36% to y 45% to sit around the fire at its new height.
  - Counter modules now share one height (131.641 arena units) and abut edge to edge at their
    natural aspect ratios: 0 to 25.2018, 25.2018 to 49.7569, 49.7569 to 74.7982 and 74.7982
    to 100 percent. The old layout gave every module 28% width and overlapped neighbours by
    4%, which put the later module on top of the earlier one with a double seam.
  - Counter-top props (dough, toaster, cloche, baskets, steam, bell) were moved up in the
    shorter counter box so they still rest on the counter top.
- Regenerated the screen tour: 33 screens, 0 findings. The gallery page is at
  `artifacts/runs/2026-12-21-status/gallery.html`.

## Gates

- `bun run check`: clean
- `bun run test`: 293 pass, 0 fail
- `bun run screens`: 33 screens, 0 findings
