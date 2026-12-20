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
- The board lets the host pick the mode and the rounds (see the update below). The content pack is shown but cannot be chosen, because only one pack exists.
- The Appearance control still floats over the oven at the top right.
- Only the bakery exists. The library, post office and cellar interiors are not started.

## Update: the door and one room

- The camera now glides to the winning circle (about 1.25 s, zoom 0.48 to 1.57 on the host), a doorway veil closes, the room is revealed under it and the veil opens. Measured in the browser on the host: banner at 15.3 s, glide frames to 16.8 s, veil shut at 17.1 s, veil gone at 17.8 s. A second town update used to hide the town 270 ms into the glide; a leaving flag now holds it. Reduced motion skips the glide.
- The arena strip is no longer a dark box under the board. Its background is transparent, the wall and panelling continue behind the toasts, and the board hangs on the same wall.
- Not seen frame by frame: headless screenshots took longer than the glide, so the motion is verified by the zoom and veil timeline, not by pictures.

## Update: the board settings

The host now sets the game on the chalkboard while everyone waits in the lobby: a Mode drop-down (Classic or Split Decision) and a Rounds drop-down (3 to 12, the catalog's range). They send a set_game message, handled by configureHotTakes in src/room-state.ts. It is host-only, lobby-only, keeps the game's serial, validates the range, and refuses Split Decision with fewer than two players. Switching to Split Decision without a round count picks twice the players, capped at 12. Tests cover the rule, the message and the board markup. The fuzz test was given a 60 s timeout, because it takes about 6 s and bun's default is 5 s.
