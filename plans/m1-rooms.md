---
id: m1-rooms
status: doing
track: engine
depends: [m0-spike]
touches:
  - src/room-state.ts
  - src/room.ts
owner: ai
---

# Engine and Hot Takes

Lobby, join, reconnect, host controls, scoring and the phase machine, proven on Hot Takes including Split Decision.

## Steps

- [ ] First deploy with wrangler deploy (moved from M0; waits on Tjakoen's yes).
- [ ] Phase machine: lobby, prompt, answer, reveal, score.
- [ ] Reconnect restores a player by id.
- [ ] Hot Takes and Split Decision with scoring.

## Gate

One full session with the team, nobody stuck after a refresh.
