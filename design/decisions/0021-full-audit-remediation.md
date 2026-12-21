---
id: 0021
status: accepted
---
# Full audit remediation

## Context
The full audit of 2026-12-22 found three High issues (solo Library vote alarm loop, optional
seat secrets on legacy seats, host-election deadlock), several Medium interaction and state
issues, and low tooling, map, catalogue and asset gaps. All were fixed in one remediation pass
before starting the next games.

## Decision
- **Town vote safety:** `finishTown` falls back to Hot Takes when the winning game cannot seat
  the room and closes the vote back to town when nobody is online; the alarm also clears an
  expired deadline if closing fails, so it can never retry forever.
- **Seats:** every existing seat now requires its stored secret. A legacy seat with no secret is
  locked until the host removes it; it can never be claimed by public player id. Test helpers,
  bots and integration clients all send seat secrets.
- **Host elections:** an election carries a 45 s `endsAt` deadline, closes and re-arms after
  grace when it expires, keeps the earliest grace deadline across new connections, can be
  dismissed with Not now (remembered by election `since`), and every full phone push carries the
  vote fragment so a host reclaim after hibernation clears a stale dialog.
- **Timers and disconnects:** `clock.js` only refreshes its server offset when `data-now`
  changes; disconnects push to all sockets again and re-evaluate auto-reveal; stored rooms
  resume missing phase timers and keyless legacy rooms can still elect a host.
- **Input and UX:** arena stun is a local 800 ms timer and station use works with empty hands;
  painted butter and jam sprites replace emoji; Split Decision drafts and focus survive OOB
  stage swaps (`public/town/swap.js`); first-time Escape cannot close the join modal; global
  Space handlers ignore focused controls and open town sheets.
- **Rules and catalogue:** Split and Trivia start checks count online seats; town shows the
  offline-seat Remove list; Trivia's catalogue matches its shipped individual 15-question deck
  and its host reveal states the correct answer in words; Two Truths is marked unplaced until
  it has its own ring; Bandstand and Toastie Hall rings no longer overlap blocked footprints.
- **Tooling and docs:** `screens` and `a11y` fail on findings and page errors, `e2e:town` no
  longer creates an unawaited 40 s evaluation, CI runs browser/accessibility/playtest gates,
  and `docs/HANDOFF.md` reflects the current state.

## Consequences
All gates are green, including the 150-player crowd stress run. Painted arena items and the
uniform town map are in place; the three unplaced games still need buildings and rings when they
are built.
