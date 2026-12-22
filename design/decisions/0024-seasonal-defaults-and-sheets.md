---
id: 0024
status: accepted
---
# Seasonal defaults and seasonal town sheets

## Context
The room theme was manually chosen between the base oven look, Halloween and Christmas. The
team wants the calendar to carry the seasons by default, and supplied painted forests, flags,
hanging street props, weather, rocks, and Valentine and Easter prop sheets.

## Decision
- **Monthly defaults.** A newly created room starts on `valentines` throughout February,
  `easter` in April, `halloween` in October and `christmas` in December; every other month
  starts on the base `oven` theme. The rule is pure in `src/room-state.ts` (`THEMES`,
  `SEASON_BY_MONTH`, `defaultThemeForDate`). `createRoom` accepts an optional timestamp;
  the room Durable Object supplies `Date.now()` when a room is created. Hosts can still switch
  to any theme from the room theme select.
- **Themes.** `RoomTheme` now has five values: `oven`, `valentines`, `easter`, `halloween`,
  `christmas`. The theme tokens, banner labels and room-kit grade styles cover Valentine and
  Easter; rooms without dedicated Valentine/Easter backdrops use the day art with a soft
  seasonal grade.
- **Town season layers.** `tools/town/season.py` renders all four seasons with distinct ground
  colours, tints, particles and props. Valentine uses the heart bunting, wreaths, balloons,
  bouquets, baskets, letters, sparkle, wings and headband sheet. Easter uses the egg basket,
  bunny ears, bunting, wreath, bunny basket, chicks, flowers and arch sheet. Christmas and
  Halloween also layer the supplied weather, rocks, hanging strips, flags and painted
  forest top/side strips over the base town.
- **Seasonal sheet pipeline.** `tools/art/cut-seasonal.py` uses only Pillow to cut the sheets in
  `assets/art/sheets/seasonal-*.png` into `public/art/`, including background removal for the
  Easter sheet and frame-strip assembly for the three-frame hanging props and flags. It writes
  frame metadata into `assets/art/anim-frames.json`. `bun run art:seasonal` reruns it.
- **Docs.** `docs/seasons.md` records the schedule, assets and checks. `docs/art-prompts.md`
  notes the seasonal town sheets.

## Consequences
A room created in February, April, October or December opens with the matching town season and
theme automatically. Contributors can add seasonal props by adding a sheet and names to the
cutter and season layer; the live town scene stays one generated file. The base `oven` theme is
still available all year and remains the fallback for other months.
