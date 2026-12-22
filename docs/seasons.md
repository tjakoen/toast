# Seasons and monthly defaults

TOAST has four seasonal skins plus the base oven look:

| Season | Theme id | Months | Notes |
| --- | --- | --- | --- |
| Base | `oven` | other months | The everyday Toast Town and room look |
| Valentines | `valentines` | February | Heart bunting, wreaths, balloons, bouquets, falling hearts |
| Easter | `easter` | April | Egg baskets, bunny ears, chicks, flowers, egg arch, falling petals |
| Halloween | `halloween` | October | Pumpkins, lanterns, bat bunting, purple clouds, autumn forest, witches hats |
| Christmas | `christmas` | December | Snow, gifts, wreaths, garlands, snowy forest, Santa hats |

## Monthly defaults

A newly created room starts on the season for the month it was created: February uses `valentines`, April `easter`, October `halloween`, December `christmas`, and every other month starts on `oven`. The host can still switch the room theme at any time from the room theme select in town.

The rule is pure and lives in `src/room-state.ts`: `THEMES`, `SEASON_BY_MONTH` and `defaultThemeForDate(now)`. `createRoom(code, hostKey, now)` uses the date when one is supplied; `src/room.ts` supplies the time when a room is initialised.

## Town assets

- `tools/town/season.py` owns the season props, ground colours, tints and falling particles for the town.
- `tools/art/cut-seasonal.py` cuts the painted source sheets in `assets/art/sheets/seasonal-*.png` into sprites in `public/art/` and updates `assets/art/anim-frames.json` for the three-frame strips.
- `tools/town/gen.py` draws seasonal building flags and paints the forest and side strips over the base forest; `bun run town` regenerates `public/town/town-scene.html`.
- `docs/art-prompts.md` records the prompts for any future seasonal sheets.

## Rooms

Bakery, library and windmill each ship day, Halloween and Christmas backdrops. Valentines and Easter use the day room kit with a soft seasonal grade in `public/styles/room-kit.css` and the seasonal banner and accent tokens in `public/styles/toast.css` and `public/styles/oven.css`.

## Animated town props

`tools/art/cut-town-anim.py` (`bun run art:town-anim`) cuts the swing, ducks, pond ripples, town hall clock, market scales and four-frame fountain sheets in `assets/art/sheets/town-props-anim.png` and `fountain-anim.png`. `bun run town` wires them into the live scene; the town clock hands follow the browser's clock.

## Checking

Run `bun run check`, `bun run test` and `bun run screens`. The screen tour captures all four seasonal towns in addition to every game screen. `bun run art:seasonal` recuts the seasonal sheets; the generated `public/art` files and `anim-frames.json` are checked in.
