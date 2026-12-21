---
id: 0017
status: accepted
---
# Vote bursts only update the host

## Context
In a large room, every cast vote fanned a full player screen out to every phone 150 ms later.
Only the host screen shows the live count during voting; each phone already got its own view
when it voted, and the other phones see the results together at the reveal. The same full
screen was also pushed to every socket on every disconnect, even though only the online flag
changed. This crowd work delayed new socket upgrades and made the 150-player stress run fail
its three flaky reconnects.

## Decision
`game fanOut` after a vote burst pushes only to proven host sockets. Phones still get an
immediate full update for their own vote, and the reveal or the Trivia result push reaches
everyone through the normal advance save. Disconnects in rooms above 16 sockets coalesce
their full pushes like crowd joins do. A soft update is marked sent only after `ws.send`
succeeds, so a send that throws is retried on the next tick instead of leaving that screen on
an old view with a matching key.

## Consequences
A vote burst now costs one host render per burst plus one voter render per vote rather than
one full screen per phone per burst. The 150-player stress run's echo and convergence latencies
dropped; the three flaky reconnects still time out in the local dev server under the machine
load, so the stress run remains an expected failure.
