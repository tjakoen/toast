# The room kit

Dec 20, 2026 · @Tjakoen

Every game is played in a room, and every room is assembled the same way, from one folder. A new room needs new art and one JSON file. It needs no new code.

## What a room is

A room lives in public/rooms/<id>/. The folder holds the sprites cut from the generated sheets and one file, room.json, that says where everything goes. The assembler, public/town/room.js, reads that file and builds two layers.

| Layer | Placed in | Holds |
| --- | --- | --- |
| Wall | fractions of the screen, 0 to 1 | the window, hanging lanterns, light beams, dust, anything fixed to the wall |
| Floor | arena units, 0 to 1000 across | the oven, counters, steps, crates, the bell: everything a toast can stand on or use |

The backdrop is a picture behind both. The board (the game's writing surface) is the same chalkboard element every game already uses, sized and hung from the manifest.

## Why two units

The server and the toasts live in arena units, so a station such as the bell has to be placed in the same units or a toast would stand beside it and be told it is out of reach. Wall decoration has no gameplay, so it is placed against the picture instead.

## room.json

| Field | Meaning |
| --- | --- |
| id, title, games | the folder name, a display name, and which games use this room |
| bg | backdrop file per season: day, halloween, christmas |
| board | width as a fraction of the screen, top as a fraction of the screen height, where the two chains hang as fractions of the board |
| floorY | how far up from the bottom of the screen the toasts' feet stand, as a fraction |
| wall | a list of layers, below |
| floor | a list of props, below |
| stations | the spots a toast can use, each with an id, an x in arena units and a reach |

Wall layers: sprite (a picture, with an optional themes map to swap per season), sway (a hanging lantern that swings from its top ring, with an optional glow), beam (a slow shaft of light), dust (drifting motes).

Floor props: each has an x and a width in arena units and a list of parts. A part is img (a picture, the first one with base true sets the prop's height), fire, steam, glow (a station's light), or bell (a station that swaps to a ringing frame). A prop that is a flat row of pieces, such as the counter, sets its own height with h. Parts are placed in percent of the prop. A prop that can be stood on lists platforms: each has x and w in percent of the prop and y as the percent of the prop's height that the walking surface sits at. Set flip to mirror a prop and its platforms together.

## Adding a room

1. Generate the five pictures in docs/art-prompts.md (shell, props, board, effects, season passes) and save the sheets in assets/art/rooms/<id>/.
2. Copy tools/art/room-assets.py's sections for the new sheets and run it: python3 tools/art/room-assets.py <id>. It writes the cut sprites, the fire and steam strips and the backdrops to public/rooms/<id>/.
3. Write room.json by copying the bakery's and changing the names, the positions and the stations.
4. Open /rooms/preview.html?room=<id> through any static server on the public folder, press P to see the platforms, walk a toast over every surface, and move numbers until it feels right.
5. Run the tests. src/rooms.test.ts checks that every file a manifest names exists and every number is in range.

## What is wired and what is not

The assembler and the preview are done and the bakery is the worked example. The live game still draws its older bakery room from arena.js. Moving it onto the assembler is the next step, and it needs three things on the server: stations per room instead of the two fixed ones, platforms back in the arena rules (they were removed when the board and floor became one room), and the room id in the arena fragment so a phone and the host load the same room.
