---
id: 0042
status: accepted
---
# A seated player cut off for flooding gets one retry

## Context
The room closed any socket that emptied its token bucket with 1008, which htmx does not retry. A
walking phone sends a step every 90 ms, so a network stall queues them and delivers them at once.
Against wrangler dev behind a proxy that held the phone's traffic, stalls of 3 and 5 seconds were
fine and stalls of 6, 8 and 15 seconds ended in 1008. That phone stayed off until a reload.

## Decision
A seated player's first cut closes with 1013, which htmx retries with backoff and rejoins. A second
cut within 5 seconds, or any cut of a socket with no seat, closes with 1008. A stall needs more than
5 seconds to queue a second burst, so it cannot be refused twice. A closing socket's remaining
messages are ignored. Rate and burst are unchanged.

Rejected: dropping the excess, which would lose the newest step or a queued vote without telling
anyone. Rejected: a larger burst, which only moves the stall length that breaks.

## Consequences
The phone reconnects after a long stall and takes the room's last position, so the dropped steps are
walked again. A client that ignores close codes could always open a new socket, so the bucket is
still the limit. A script that joins under fresh ids gets 1013 each time, which gives it nothing it
did not have. The last cut per player is held in memory and forgotten when the room hibernates.
