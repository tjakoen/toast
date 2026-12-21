---
id: 0018
status: accepted
---
# Client crowd throttle and targeted crowd pushes

## Context
The 150-player playtest failed because three flaky players could not open a reconnect socket
within 8 s. Joins that carried every toast to every phone were already coalesced, and vote
fan-out already went to hosts only, but a crowd still sent every phone's position at 90 ms and
pushed a full screen to every socket on every join and disconnect. The local Durable Object
spent its event loop on those messages and the reconnect handshake waited behind them.

## Decision
Phones send their position less often as the room gets bigger: 180 ms above 60 online players
and 260 ms above 100, in both Toast Town (`public/town/town.js`) and the arena
(`public/town/arena.js`). The arena fragment carries `data-total` so the arena client knows the
crowd size; the town fragment already carried it. The playtest bots match the real phone
throttle, while the hog bot keeps flooding at full rate.

In rooms above 16 sockets, a join pushes only to the host and the joining player, and a
disconnect pushes only to the host. A play socket no longer receives an unseated initial view
builds the whole map for nobody; it gets a full view after it joins. Small rooms keep the
previous all-screens behaviour.

## Consequences
A room of 150 now passes `bun run playtest:crowd` locally: 47 s, 0 drops, convergence p95
152 ms, echo p95 226 ms, with the same stress run and spammer. Phones in big rooms update their
own movement less smoothly (about 4 Hz at 150) in exchange for a room that stays responsive.
