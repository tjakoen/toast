# Polish and gameplay pass, 2026-12-22

## Findings fixed

- **Hot Takes pack choice under seasonal themes:** a Christmas or Halloween room overrode an
  explicit Spicy pack with the holiday deck. Seasonal takes now only dress the default classic
  pack; Spicy and any other explicit pack win. Regression test added.
- **Library foreground:** the flat reading-desk sprite clashed with the painted library and
  blocked the clean floor. Removed it, moved the bell to a small floor bell overlay, moved the
  lamp station to the painted side-table lamp, and put all library item spots on the floor.
- **Arena seasonal accessories:** toasts in the arena now wear the same seasonal hat as the town
  (Valentine headband, Easter ears, Santa hat, witch hat) through the room theme; hats are
  refreshed if the theme changes and stay out of the normal picker.
- **Boards as focal point:** enlarged the host chalkboard from 46-52% to 68% of the room
  width and moved it up slightly; slate text now scales up with the board and stays clear of
  the arena toasts.
- **Chalk readability:** removed the heavy SVG chalk displacement filter from the host slate, brightened
  chalk and dim colours, and used a subtle dark offset shadow instead, so letters stay crisp.
- **Themed fullscreen:** fullscreen board surface, wooden frame, trim, edge and the Full screen /
  Exit button now use theme tokens with dedicated Christmas, Halloween, Valentines, Easter and
  base oven palettes; fullscreen padding and font scaling were rebalanced.
- **Fullscreen lifecycle:** leaving a game back to town now exits the fullscreen board automatically,
  restoring the town controls and updating the button state.
- **Theme asset isolation and blink fix:** forest alternates were all display:block because `.bb>img`
  outranked `.forest-alt`; every season stacked base + Christmas + Halloween forests and the top
  image could flicker on lazy load. Seasonal forest and side-forest classes now use full theme
  names, hidden alternates lose correctly, and forest alts load eagerly so switching seasons never
  pops or blinks. Each season layer and flag set is grouped by full theme id.
- **Town seasonal placement:** reduced and raised Valentine/Easter bunting so it sits on the
  roofline instead of covering the Town Hall sign; moved the big holiday arches off the spawn
  path; removed accessory props from the path; resized balloons; moved the animated market scales
  beside the stall so they are visible without covering the ring label.
- **Gameplay coverage:** added engine regression tests for seasonal-pack precedence, full
  autoplays of all three games back to town with session logging, late-audience eligibility in
  every answer game, seasonal room backdrops and seasonal accessory metadata.

## Verification

- `bun run check`: clean
- `bun run test`: 347 pass, 0 fail
- `bun run test:integration`: 15 pass, 0 fail
- `bun run e2e:counter`, `e2e:game`, `e2e:trivia`, `e2e:estimate`, `e2e:town`: passed
- `bun run a11y`: all 10 audited screens pass
- `bun run screens`: 44 screens, 0 findings
- `bun run playtest`: rooms of 8/30/60, 0 drops
- `bun run playtest:crowd`: 150 players, 0 drops
- Themed screen runs with `THEME=valentines` and `THEME=easter` passed all 44 screens with 0
  findings; inspected bakery, library and windmill backdrops, library bell/lamp stations, and
  seasonal hats in arena.
