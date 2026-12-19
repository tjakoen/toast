---
id: 0003
status: accepted
---
# Painted sprites on a CSS 3D ground for Toast Town

## Context
The storybook reference was too detailed for hand-written SVG. The owner's portfolio already solves a CSS 3D zoom-out.

## Decision
Generate the art as transparent sprite sheets from one prompt template (docs/art-prompts.md), cut them with tools/art, and stand each sprite up as a billboard on a ground plane tilted with rotateX. The camera is one transform: the host sees the whole town, a phone follows its player.

## Consequences
The art matches the reference and depth sorting comes free. Characters are cut above the legs so the walk can swing them. New art must pass tools/art/asset-check.py. The windmill sails stay still until a split body and sails asset exists.
