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
owner: ai
---

# Engine and Hot Takes

Lobby, join, reconnect, host controls, scoring and the phase machine, proven on Hot Takes including Split Decision.

## Steps

- [ ] First deploy with wrangler deploy (moved from M0; waits on Tjakoen's yes).
- [x] Phase machine: lobby, prompt, answer, reveal, score.
- [x] Reconnect restores a player by id.
- [x] Hot Takes and Split Decision with scoring.

## Gate

One full session with the team, nobody stuck after a refresh.

Proven locally with three phones and the host screen over five Classic rounds and six Split
Decision rounds, including phone and host refreshes (`bun run e2e:game`). The live team session
waits on the first deploy.
