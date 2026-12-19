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
- [x] A test page where 20 phones bump one counter.
- [ ] First deploy with wrangler deploy.

## Gate

Fragments render in a Durable Object and swap on every phone.

## Resume card

- Stopped: Counter rules, the engine-rendered counter fragment, public/counter.html and the audit fixes are committed locally through 3e2a3ee; the first wrangler deploy was not run.
- Next: After Tjakoen says yes, run bunx wrangler deploy, then open /counter.html?code=QWXZ on 20 phones and confirm every phone swaps the counter.
- Waiting on: Tjakoen yes for the first wrangler deploy and for pushing 4 local commits to main.
- Ended: handoff
- Left: 2026-12-19T06:40:05.926Z by opencode (deepseek-v4.1-flash-free) on Tjakoens-MacBook-Air.local
