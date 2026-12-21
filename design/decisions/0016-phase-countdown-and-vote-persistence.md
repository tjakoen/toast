---
id: 0016
status: accepted
---
# Phase countdown and crowd vote persistence

## Context
Phase timers and auto-advance landed, but players could not see when a phase would move on.
The audit also noted that every vote wrote the room state to storage, which is costly in a
crowd burst.

## Decision
The host and phone stage fragments carry `data-phase-ends` with the server deadline. A small
local script, `public/town/clock.js`, reads the `data-now` server clock already pushed in the
town fragment and draws a fixed `#turn-clock` badge reading "Auto-advance in Ns" while a
timed phase is running, hiding it when no timer exists or the phase is untimed.

In rooms above 16 sockets, `saveVote` coalesces persistence into one `ctx.storage.put` 50 ms
after a vote burst instead of writing on every vote. Small rooms still write immediately so
the existing synchronous tests and the simple case stay unchanged. A full non-vote save
cancels a pending vote write and persists the latest state itself.

## Consequences
Players see the phase clock without waiting for a full fragment push. A crowd vote burst pays
one storage write rather than one per vote, with at most a 50 ms durability window during the
burst. The 150-player stress run still fails on three flaky reconnects in the local dev
server, though joins and convergence are far better than the audit baseline.
