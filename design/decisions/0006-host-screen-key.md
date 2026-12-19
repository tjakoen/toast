---
id: 0006
status: accepted
---
# The host screen claims a per-room key

## Context
The host screen is a shared tab on the call, opened by the first person to set up the room. The room code is handed to every player, so opening `host.html?code=CODE` must not be enough to advance phases, start games or see private state.

## Decision
The host screen generates a random key in its browser and claims the room with it on the first connection. The room stores that key and refuses another key. Host actions are authorised by the key, not by the URL surface parameter, and an unproven host socket never receives host fragments. The key lives in `localStorage` per room code so a refresh keeps the host controls; a player socket refreshes by reusing its saved player id.

## Consequences
A player who knows the room code cannot take over the host screen from another browser. Moving the host screen to a different browser needs the original key in M1; sharing or recovering it across devices can come with accounts in a later milestone. The key depends on the browser not clearing storage mid-session.
