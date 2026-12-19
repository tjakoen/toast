---
id: 0006
status: accepted
---
# The room mints a host key when it is created

## Context
The host screen is a shared tab on the call, created by the first person to set up the room. The room code is handed to every player, so opening `host.html?code=CODE` must not be enough to advance phases, start games or see private state.

## Decision
Creating a room through `POST /api/rooms` mints its four-letter code and a random host key together, and the Durable Object reserves that key before any socket connects. A room exists only after that creation call: a socket to a code that was never created is refused with a 404 instead of opening a hostless lobby. The host screen keeps the key in `localStorage` under `toast:host:<code>`, opens the socket, and sends `claim_host` with that key. The room accepts only the reserved key: host actions are authorised by the key, not by a player id or the URL surface parameter, and an unproven host socket never receives host fragments. `host.html` without a code offers a create button and a reopen form only for rooms whose key this browser holds. A player socket refreshes by reusing its saved player id.

## Consequences
A player who knows the room code, or opens the host screen in another browser, cannot take over host controls. Moving the host screen to a different browser or clearing storage loses the controls; sharing or recovering the key can come with accounts in a later milestone.
