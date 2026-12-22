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

Bakery, library and windmill each ship all five seasonal backdrops: day, Valentines, Easter, Halloween and Christmas. Their `pack.json` files list every backdrop, and the room manifests pick the right image from the host theme. Seasonal banner and accent tokens live in `public/styles/toast.css` and `public/styles/oven.css`.

## Seasonal flags and toast accessories

- Valentine and Easter building flags are cut from `season-valentines-flags.png` and `season-easter-flags.png` into three-frame strips and replace the base flags during those seasons.
- Valentine toasts wear a heart-balloon headband and Easter toasts wear bunny ears. The accessory sheets are keyed to transparency by `cut-seasonal.py` and written to `public/art/hat-valentines-headband.webp` and `hat-easter-bunny-ears.webp`; `assets/art/hats.json` holds their crown anchors and the live town swaps them in seasonally without adding them to the normal picker.

## Animated town props

`tools/art/cut-town-anim.py` (`bun run art:town-anim`) cuts the swing, ducks, pond ripples, town hall clock, market scales and four-frame fountain sheets in `assets/art/sheets/town-props-anim.png` and `fountain-anim.png`. `bun run town` wires them into the live scene; the town clock hands follow the browser's clock.

## Checking

Run `bun run check`, `bun run test` and `bun run screens`. The screen tour captures all four seasonal towns in addition to every game screen. `bun run art:seasonal` recuts the seasonal sheets; the generated `public/art` files and `anim-frames.json` are checked in.
