# 7. Keep room themes and browser appearance separate

- Status: accepted
- Date: 2026-12-19

## Context

The host needs to set a shared look and choose seasonal content. Players also need to
choose the contrast that works on their own screen.

## Decision

Persist the room preset with the game state and let the host change it between games.
Render the preset into the same fragments that carry the game view. Keep Light, Dark,
and System as a separate browser preference, shared across pages on that device.

## Consequences

Refreshing a host or phone retains the room preset without overriding the browser’s
appearance. Classic takes come from the selected preset and stay consistent throughout
the game. The live town follows browser appearance and lets a device change it from the town
Settings plaque without changing the room theme.
