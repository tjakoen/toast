# 0039: The host panel folds, and unbuilt games have no sign

Date: 2026-12-30

## Status

Accepted.

## Context

On the shared screen the host panel took a full column beside the town, and grey "soon" labels
for games that are not built floated among the buildings.

## Decision

The panel shows the vote and its length. Game picking, the player list and the room theme sit in a
fold that stays open across redraws. The town keeps the full width unless the panel is taller than
half the screen. Unbuilt games draw no label.

## Consequences

Starting a game directly takes one more click. Players no longer see what is coming from the town.
