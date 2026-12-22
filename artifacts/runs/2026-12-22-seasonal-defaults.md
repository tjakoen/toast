# Seasonal defaults and town sheets, 2026-12-22

Decision record: `design/decisions/0024-seasonal-defaults-and-sheets.md`.

## What changed

- Added five room themes: `oven`, `valentines`, `easter`, `halloween`, `christmas`, with
  labels, banner accents, token overrides and room-kit grades for Valentine and Easter.
- Monthly defaults for newly created rooms: February `valentines`, April `easter`,
  October `halloween`, December `christmas`, other months `oven`. `createRoom` accepts a
  timestamp and the Durable Object passes `Date.now()` on room creation.
- Added seasonal town layers for all four seasons in `tools/town/season.py`, with distinct
  ground colours, tints, particle effects and props.
- Added `tools/art/cut-seasonal.py` (`bun run art:seasonal`) and cut 12 supplied sheets into
  50+ town sprites and four three-frame flag strips plus six three-frame hanging strips.
- Wired painted seasonal forests and side strips, building flags, hanging lanterns/signs/
  candy and witch strips, clouds, snowflakes/holly/leaves, rocks, Valentine props and Easter
  props into the generated town scene.
- Updated docs (`docs/seasons.md`, `docs/art-prompts.md`, `docs/HANDOFF.md`, `CLAUDE.md`),
  tests, and the screen tour now captures all four seasonal towns (44 screens).
- Added animated town props: three-frame swing seat on its A-frame, three-frame swimming
  ducks, two-frame pond ripples, the town hall clock face with live-rotating hands, two-frame
  market scales, and a four-frame fountain replacing the static fountain and CSS droplets.
  Cut with `tools/art/cut-town-anim.py` (`bun run art:town-anim`).

## Gates

- `bun run check`: clean
- `bun run test`: 339 pass, 0 fail
- `bun run test:integration`: 15 pass, 0 fail
- `bun run a11y`: all 10 audited screens pass
- `bun run screens`: 44 screens, 0 findings (Valentine, Easter, Halloween and Christmas towns)
- `bun run e2e:trivia`, `e2e:estimate`, `e2e:town`, `e2e:game`: passed (run in sequence)
- `bun run e2e:town`: passed again after the animated town prop update

## Notes

- Valentine and Easter room themes now use dedicated painted backdrops for bakery, library
  and windmill, with matching pack entries. Seasonal flags and toast accessories (heart
  headband, bunny ears) are wired into the town; the accessories stay out of the normal hat
  picker and appear only in season.
- Seasonal town assets are self-hosted in `public/art/`; the source sheets are in
  `assets/art/sheets/seasonal-*.png`.
- Dedicated Valentine and Easter room backdrops for all three rooms, Valentine/Easter flag
  strips, and the heart-balloon headband and bunny-ears seasonal toast accessories are wired
  in (`design/decisions/0026-seasonal-room-backdrops-flags-and-accessories.md`).
