---
id: 0027
status: accepted
---
# Town animation and asset-loading polish

## Context
The seasonal town still flashed and popped when players looked at it. Three separate causes sat
behind that: theme prop images were lazy-loaded inside hidden season groups, painted multi-frame
strips were trimmed and centred per frame so the pole, bracket or basin jumped as the art changed
width, and the swing stepped between painted seat frames that did not share hook spacing. Toast
avatars also became briefly visible before their replacement images decoded, and room theme swaps
set new image sources without preloading them.

## Decision
- Cut seasonal flags, hangers and other three-frame painted sets as anchored four-frame A,B,C,B
  loops. The pole, bracket, stake or sink stays at the left edge in every frame, so the mount is
  planted while the cloth or lantern sways. `assets/art/anim-frames.json` carries the frame count
  and each strip's own gentle period.
- Cut the swing as a planted A-frame and one registered centre-seat layer. The town rotates only
  the seat layer around the painted hook midpoint recorded in `assets/art/swing-anchor.json`.
- Cut the fountain on the source sheet's fixed 500px columns with one shared crop and a warm-grey
  key that restores blue/white water. The basin stays registered across frames and plays on a
  slower 3.2s loop.
- Make every town image eager and decode the whole scene, including hidden seasonal layers, CSS
  strip backgrounds and seasonal hats, before the loader clears. The loader has an 8s slow-network
  guard.
- Preload and decode every room backdrop, themed wall sprite, prop, clip, item and board image
  before revealing the room or swapping its theme.
- Hide an avatar while its replacement art decodes and reveal it only for the latest dress call;
  fix the initial `cssText` overwrite that had made newly spawned toasts visible before their
  images arrived.

## Consequences
Theme switches and room entry make no art requests and paint no unpainted frames after the first
load. Seasonal props sway from planted mounts, the fountain stays put while its water moves, and
the swing frame stays fixed while the seat swings in one direction then back. The legacy
`swing-seat-strip` sprite and stale `lantern-strip`/`sign-strip` metadata entries are gone.
