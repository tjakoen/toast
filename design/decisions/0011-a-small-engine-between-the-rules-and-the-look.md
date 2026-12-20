---
id: 0011
status: proposed
---
# A small engine between the rules and the look

## Context
The room kit started as a way to dress one bakery and became the thing that draws every scene: a manifest of cut sprites, layers on one scaled stage, lights, contact shadows, particles and reactions. The town is drawn by a different, hand-written script (town.js) with its own camera, sprites and animation. Both are constrained by the same problem: art arrives as flat images, animation is CSS tricks bolted on per prop, and every new room or building means editing script. The owner wants to stop being limited by the assets and build the game properly.

## Decision
Extract a small 2D scene engine, called the engine here, that sits between BATCH (rules, state, rooms, transport) and GRAIN (tokens and UI). It is not a general game engine. It owns four things only.

1. A sprite and animation format. A sprite is a sheet plus named clips (idle, run, jump, land, wave, cheer) with frame rects, timings and anchor points. Characters, props and effects use the same format, so a toast and a flickering oven are both clips.
2. A scene file. One JSON file describes a room, the town or a game floor: layers, sprites, lights, colliders and platforms, stations and item spots, camera rules. The room.json files are the first draft of it.
3. A renderer. Renders a scene to the DOM today, behind an interface that a canvas or WebGL path can replace when a crowd needs it. Camera follow, frame and map modes move into it.
4. An asset pipeline. The art checks and cutters in tools/art become one command that takes a sheet and emits cut sprites, a clip file and a manifest entry.

The rules stay where they are. Platforms and stations are declared in the scene file and read by the pure rules in arena.ts, so the server finally validates what the client draws.

## Consequences
New rooms, buildings and games are data plus art, not script. The town and the arena share one camera and one sprite path. The server can check platform standing, which closes the gap the room kit left open. The cost is a migration: the room kit moves first, then the town, one piece at a time, with the screen tour and both e2e runs green after each. The engine stays inside this repo until a second project needs it, and only then is it published beside BATCH and GRAIN.

## Open questions
Whether the renderer stays on the DOM or moves to canvas, to be decided by the 150 player crowd test and not by taste. Whether clips are authored by hand, cut from generated sheets, or both. Where the scene schema is validated, in the build or in the worker.
