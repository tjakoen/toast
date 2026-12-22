---
id: 0025
status: accepted
---
# Animated town props

## Context
The town used a static swing, three static duck sprites, CSS-only pond ripples, a painted town
hall clock, a static market scales painting and a static fountain with CSS droplets. New painted
animation frames arrived for each of these.

## Decision
- The sheets `assets/art/sheets/town-props-anim.png` and `fountain-anim.png` are cut by
  `tools/art/cut-town-anim.py` (`bun run art:town-anim`) using Pillow only.
- The swing is the painted A-frame plus a three-frame seat strip; ducks are a three-frame strip;
  pond ripples are a two-frame flat strip; market scales are a two-frame strip.
- The fountain becomes a four-frame animated strip replacing the static image and CSS water
  droplet/ripple particles.
- The town hall gets the painted clock face with separate hour and minute hand sprites; the
  live town script rotates them to the browser clock, refreshed every fifteen seconds.

## Consequences
Town life reads as animated from the same generated one-file scene, with no extra runtime
fetch for each prop. The old static sprites stay in `public/art` only as unused legacy assets.
