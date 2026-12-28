---
id: m1-rooms
status: doing
track: engine
depends: [m0-spike]
touches:
  - src/room-state.ts
  - src/room.ts
  - src/fragments.ts
  - src/hot-takes.ts
  - public/host.html
  - public/play.html
  - public/styles/toast.css
  - public/styles/oven.css
  - public/styles/appearance.js
owner: ai
---

# Engine and Hot Takes

Lobby, join, reconnect, host controls, scoring and the phase machine, proven on Hot Takes including Split Decision.

## Steps

- [x] First deploy with wrangler deploy, 2026-12-29, at https://toast.tjakoen-s.workers.dev (Tjakoen asked for it). The team session this milestone's gate needs has not been played.
- [x] Phase machine: lobby, prompt, answer, reveal, score.
- [x] Reconnect restores a player by id.
- [x] Hot Takes and Split Decision with scoring.
- [x] Polish The Oven on host and phone, add browser appearance controls, and prove a room-wide Christmas theme with seasonal Classic takes.

## Gate

One full session with the team, nobody stuck after a refresh.

Proven locally with three phones and the host screen over five Classic rounds and six Split
Decision rounds, including phone and host refreshes (`bun run e2e:game`). The live team session
waits on the first deploy.
