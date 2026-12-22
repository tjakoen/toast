---
id: 0026
status: accepted
---
# Seasonal room backdrops, flags and toast accessories

## Context
The first seasonal pass used the day room art with a grade for Valentine and Easter, kept base
flags all year, and had no seasonal toast accessories. Painted Valentine and Easter room
backdrops, flag sheets and accessory sprites arrived for every room.

## Decision
- Bakery, library and windmill ship `bg-valentines.webp` and `bg-easter.webp` alongside day,
  Halloween and Christmas, with source images and matching `pack.json` entries. The room theme
  now selects all five backdrops directly; the leftover seasonal grade is reduced to a hint.
- Valentine and Easter flags are cut into three-frame strips and replace the base building flags
  during their seasons, matching the existing Christmas and Halloween flag behaviour.
- Toasts wear a seasonal accessory: a heart-balloon headband in February and bunny ears in April,
  joining Santa hats in December and witch hats in October. Accessory sheets are keyed to
  transparency, saved as `hat-<name>.webp`, anchored in `assets/art/hats.json`, and kept out of
  the year-round hat picker.

## Consequences
Every month with a seasonal default now has a fully matching room, town, flags and toast look.
The seasonal accessory sprites reuse the existing crown anchor system, so no new rig or picker
code was needed beyond `seasonHat()` mapping and `meta.pickHats`.
