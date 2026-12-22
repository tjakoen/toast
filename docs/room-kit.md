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

Clips: the scene file has a clips map. A clip is a strip of equal frames in one picture, with src, frames, w and h (one frame's size), fps, and optionally glow (a halo colour) and rise (px and seconds, a drift upward that fades in and out). A part of kind clip names one with its clip field and may set delay. The bakery's oven fire and counter steam are clips. Smoke is still a particle emitter and moves onto the engine with the renderer in step 4.

Toast moves: a toast is a body and two legs. Its moves are rig clips in public/town/toast-rig.json: seconds, easing, loop, and keyframes per part (body, legL, legR), where a frame is any CSS transform property. rig.js compiles them to keyframes once, and a clip plays while its class (run, air, land, punch, stun) is on the toast. To add a move, add a clip and toggle its class from arena.js.

Floor props: each has an x and a width in arena units and a list of parts. A part is img (a picture, the first one with base true sets the prop's height), clip (a moving strip, see below), smoke (a puff emitter), glow (a station's light), or bell (a station that swaps to a ringing frame). A prop that is a flat row of pieces, such as the counter, sets its own height with h. Parts are placed in percent of the prop. A prop that can be stood on lists platforms: each has x and w in percent of the prop and top as the height of the walking surface in arena units. The browser and the server both stand on top, so they cannot disagree. Set flip to mirror a prop and its platforms together.

## Adding a room

1. Generate the five pictures in docs/art-prompts.md (shell, props, board, effects, season passes) and save the sheets in assets/art/rooms/<id>/.
2. Copy tools/art/room-assets.py's sections for the new sheets and run it: python3 tools/art/room-assets.py <id>. It writes the cut sprites, the fire and steam strips and the backdrops to public/rooms/<id>/.
3. Write room.json by copying the bakery's and changing the names, the positions and the stations.
4. Run the game (bun run dev), open a host screen and a phone, and add ?room=<id> to the arena's page address to load that room. Walk a toast over every surface and move numbers until it feels right.
5. Run the tests. src/rooms.test.ts checks that every file a manifest names exists and every number is in range.

## What is wired

The live game runs on the assembler. The host and the phones both build one scene from the manifest: the backdrop, the wall, the board, the furniture and the toasts are one 1920 by 1080 picture that scales as a single piece, so a prop is always the size of the room around it. A phone shows a window onto the floor that follows its toast, at the same proportions. The board's slate is where the game's own text is laid, and the page's rem is sized from it, so the chalk grows with the room.

The server reads the same manifests through `src/rooms.ts`: a game starts with its room id in state, the arena fragment carries `data-room`, and the client swaps the scene when the game changes rooms. The server checks platforms, stations and item spots from that manifest, so adding a room needs only a folder and a manifest. Four rooms ship: the bakery for Hot Takes, the library for Trivia and Name That Stack Trace, the windmill for Estimate It, and the town hall for Category Clash. The town hall reuses the library interior assets until a dedicated painted town hall pack lands. The banner on the host and phone pages reads the active room from the state fragment instead of being hard-coded.

The library, windmill and bakery backdrops are painted day, Halloween and Christmas images in `assets/art/rooms/<room>/`, declared in each room's `pack.json` and cut into `public/rooms/<room>/bg-*.webp`. The library keeps only its interactive reading desk and lamp/bell stations in front of the painted shelves; the windmill keeps overlays for the painted hearth and mill bell. `tools/art/room-pack.py` uses NumPy and SciPy when present and falls back to pure Pillow otherwise, so `bun run art:room bakery --check` runs on a bare laptop.

## Cutting a new room

Put the generated sheets in assets/art/rooms/<room>/ and write a pack.json beside them. It lists operations: backdrop (a themed background), pieces (cut a transparent sheet into sprites by reading order), crop (cut a fixed box), and strip (frames side by side, optionally declared as a clip). Run bun run art:room <room>. The tool cuts to public/rooms/<room>/, writes the bg map and the clips into room.json (frame count and size come from the cut, so they cannot drift), and then validates the scene. The layout, props, platforms and stations in room.json stay hand authored. Use --check first to compare against the live room without changing it. Grade the sheets with bun run art:check before cutting.
