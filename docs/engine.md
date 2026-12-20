# The TOAST engine

This is the plan for the engine described in decision 0011. It is a small 2D scene engine, extracted from the room kit and the town, that sits between BATCH and GRAIN. This page says what it is, what it is not, and the order the work happens in.

## What it is

The engine draws scenes from data. A scene is a room, the town or a game floor. It holds layers, sprites, lights, platforms, stations and a camera. The rules that decide what happens stay in the pure files, room-state.ts and arena.ts, and read the same scene data so the server and the screen cannot disagree.

## What it is not

It is not a general game engine. It has no physics beyond what the arena already needs, no editor, and no plugin system. If a feature is not needed by the town, a room or a game that exists, it does not go in.

## The four parts

| Part | Today | After |
|---|---|---|
| Sprites and clips | Static cut images, with CSS keyframes per prop | A sheet plus named clips with frame rects, timings and anchors |
| Scene file | One room.json per room, the town hand-built in town.js | One schema for rooms, the town and game floors |
| Renderer | room.js and town.js, two cameras | One renderer with follow, frame and map camera modes |
| Asset pipeline | Several Python cutters and a checker | One command from a generated sheet to cut sprites, clips and a manifest entry |

## Order of work

1. Done: the scene schema (src/scene.ts), with a test that loads every room file against it.
2. Done: platforms carry a surface height in arena units, and arena.ts reads them through surfacesOf, so the server validates standing. Stations and item spots still live in both places, with a test that they match.
3. Mostly done: frame clips are in the scene file (the oven fire and counter steam), and the toast's moves (run, air, land, punch, stun) are rig clips in public/town/toast-rig.json, compiled to CSS keyframes once by public/town/rig.js. A toast is a body and two legs, so its moves are keyframes per part, not frame strips. Still to move: the emotes (wave, cheer, hop) and the smoke emitter. Frame strips for toasts wait for a character sheet.
4. Mostly done: the camera maths (fit, follow, frame, letterbox, slide) is one pure module, public/town/camera.js, with tests. The town's host frame and map modes, the phone follow mode, and the room scene's letterbox and sliding window all call it. Still to do: the town and room scene still own their own DOM transforms, so the renderer itself is not yet one thing.
5. Built: one command, python3 tools/art/room-pack.py <room> (bun run art:room <room>), reads assets/art/rooms/<room>/pack.json and cuts the backdrops, sprites, crops and frame strips, writes the backdrop map and the clips into room.json from the cut itself, then validates the scene and checks that every picture it names exists. --check cuts into a temp folder and compares without touching the live room. The bakery's pack replaces the old room-assets.py. Still to do: use it to produce the next room.
6. Run the 150 player crowd test and decide whether the renderer needs a canvas path.

Each step ends with the type check, the unit tests, the screen tour and both e2e runs green, and a screenshot at host and phone size.
