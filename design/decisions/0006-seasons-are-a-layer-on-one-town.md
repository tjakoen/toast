---
id: 0006
status: accepted
---
# Seasons are a layer on one town, not repainted towns

## Context
The owner supplied a Halloween scene, a Christmas scene and a sheet of seasonal props as the reference for the holiday themes. Repainting the whole map for every season would triple the town art and make every new building a three-way job.

## Decision
The town stays one scene. A season is a layer on top of it: ground colors set by CSS variable, sprite props cut from the season sheet and placed in world units, a tint, falling particles and a recolored plaque. The layer switches on one attribute, data-season on the stage, and the default town is byte-for-byte the same scene without it. The two full-town paintings are kept as the look to match and are not used as backdrops.

## Consequences
A new season is a prop list, a palette and a plaque color in tools/town/season.py. The town can follow the room's theme by setting one attribute when M7 wires it to the room socket. Roof snow is one cap sprite scaled to each building, so it needs hand tuning per building, and seasonal hats are not done yet.
