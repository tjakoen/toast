---
id: m0-spike
status: doing
track: engine
depends: []
touches:
  - src/worker.ts
  - src/room.ts
  - src/room-state.ts
  - src/fragments.ts
  - wrangler.toml
owner: ai
---

# Spike: one room on Workers, fragments on every phone

Port enough of the BATCH composition engine to Workers to prove the shape. One Durable Object per room, the htmx ws extension connected, and a fragment that every phone swaps when anyone acts.

## Steps

- [x] Worker routes /room/CODE/ws to the room's Durable Object.
- [x] Room rules live in room-state.ts with tests (join, leave, host handoff, walking, voting).
- [x] Fragments escape player text and swap out of band.
- [x] Port the HTMLRewriter composition engine from BATCH (src/render.ts, design/decisions/0005).
- [ ] A test page where 20 phones bump one counter.
- [ ] First deploy with wrangler deploy.

## Gate

Fragments render in a Durable Object and swap on every phone.

## Resume card

- Stopped: Engine ported to src/render.ts with tests and decision 0005, committed locally as 346f42d.
- Next: Render a counter fragment through the engine in room.ts and add the 20-phone counter test page.
- Waiting on: Owner consent to push 346f42d, and an auditor review of the port.
- Ended: handoff
- Left: 2026-12-19T06:20:44.401Z by claude on Tjakoens-MacBook-Air.local
