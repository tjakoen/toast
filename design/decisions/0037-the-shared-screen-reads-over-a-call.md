---
id: 0037
status: accepted
---
# The shared screen is framed for a video call

## Context
On a shared screen the toasts and their names were a few pixels tall, some vote labels sat behind
buildings, and the Category Clash grid shrank the clue and the results until nobody could read them.

## Decision
The host camera closes in on the group between votes and shows the whole town while a vote is open,
so every circle is visible when it counts. Names are sized in screen pixels on the host, and vote
labels are drawn in front of buildings. Category Clash shows its grid with the clue prompt only;
answering and the reveal get the whole board.

## Consequences
Between votes the far edges of the town can be off the shared screen. The map button still shows all
of it.
