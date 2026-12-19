# Run report: the bakery room

## What changed

A game no longer swaps the town for a plain panel. Once the arena is open, the page becomes the bakery: a papered wall with a window, shelves of loaves and the oven mouth behind the game, a wooden counter above the floor strip, and the stage panel restyled as a chalkboard on a wooden frame with a chalk ledge. The board slides in with a short fade when the game starts. The lobby board now chalks the game's player range, how the present head count lines up (one table, teams or heats) and the catalog's host settings, all read from src/games.ts through chalkSetup in src/fragments.ts.

## Gates

- bun run check: clean.
- bun test src: 215 pass, 0 fail.
- bun run screens: 25 screens, 0 findings. Host and phone shots of the lobby, the take, the reveal and the arena were read by eye.

## Not done

- The room is CSS and one inline SVG, not a painted sprite sheet in the town's art style. tools/art has no interior kind yet.
- The counter, shelves and oven are scenery. Toasts cannot interact with them yet.
- The board's settings are read-only. Mode is still chosen on the pick buttons, and rounds and pack are not settable.
- No camera move from the town into the building. The existing pick banner still fades to the room.
- The Appearance control still floats over the oven at the top right.
- Only the bakery exists. The library, post office and cellar interiors are not started.
