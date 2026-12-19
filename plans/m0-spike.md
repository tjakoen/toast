---
id: m0-spike
status: done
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
- [x] A test page where 20 phones bump one counter (20 headless browser pages, `bun run e2e:counter`).

## Gate

Fragments render in a Durable Object and swap on every phone.

Proven locally on 2026-12-19 with 20 browser pages through the real htmx ws extension. The first
live deploy moved to [M1](m1-rooms.md) and stays gated on Tjakoen's yes.

## What we learned

- Topic: toast m0 spike
- Changed: Added the M0 counter rule, engine-rendered counter fragment, phone test page, engine audit fixes, 20-page Playwright browser check and the plan report.
- Why: M0 gate (fragments render in a Durable Object and swap on every phone) is proven locally with 20 real browser pages; the first deploy moved to M1 pending owner yes.
- Dropped: First deploy with wrangler deploy was not run; two rendered-engine parity edges stay carried for the upstream BATCH return.
- Remember: Counter page loads htmx from jsdelivr; bun run e2e:counter starts wrangler dev and drives 20 Playwright pages.
- Closed: 2026-12-19T06:46:17.647Z by opencode (deepseek-v4.1-flash-free) on Tjakoens-MacBook-Air.local
