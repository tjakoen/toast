---
id: 0009
status: accepted
---
# A side-view arena runs under every game

## Context
In a game most people wait for the others to answer. The owner asked for something to do while they wait: a 2D platform strip where toasts can move, punch each other and use items.

## Decision
During any phase except the town, the host screen and each phone show a strip with a side-view arena. The rules live in src/arena.ts as pure functions over the room state, and the room pushes a small arena-state fragment, so the arena works like the town does: the phone predicts its own toast and the room enforces the limits. It never changes a game's score, so a punch cannot decide a round.

## Consequences
The room handles three more messages and broadcasts to every screen at the same soft rate as the town. Items and platforms are a fixed layout in code. Punches have no effect on points, so the arena can be tuned freely without touching game balance.
