---
id: 0008
status: accepted
---
# The town is a cached scene driven by a data fragment

## Context
The painted town was a prototype with fixed demo people. The game needs the real players walking in it, on a phone and on the shared screen, and the owner asked for a working loop on a static page with no new database. The room already pushes HTML fragments, and the rule that the browser holds no game state is the reason the stack stays small.

## Decision
The scene is built once, without people, into public/town/town-scene.html and loaded into a shadow root, so it caches and its styles stay isolated. The room sends a small hidden fragment, townState, that lists the players and the circle counts, and town.js draws the people from it. Walking is the one thing the client does ahead of the room: a phone moves its own toast at once and the room corrects it, because a joystick that waits for a round trip feels broken. All rules stay in room-state.ts: the step cap, the footprints, the vote and the clock. The room batches walking into one broadcast every 90 ms and one storage write every 3 seconds. The map (circles, footprints, avatar lists) lives in one JSON file that both the rules and the generator read. Persistence is the browser's localStorage and HTTP cache plus the room's existing Durable Object storage; there is no new database.

## Consequences
The client script rule widens from the camera, Sketchy and Coding Race to include the town people and input. The scene can be cached for a week. A player can in principle send a step that the room has to refuse, so the room, not the phone, stays the authority on where a toast stands. Footprints are hand placed and need a look with ?blocks whenever a building moves.
