# Toast Town

Toast Town is the lobby: a painted bakery town where everyone walks around between games and
votes by standing in a building's glowing circle. This page is how it's built and how to change it.

## How it's drawn

The ground is one flat plane, 2200 by 1500 world units, tilted back 50 degrees with rotateX inside
a perspective wrapper. Grass, cobbles, paths, the pond, the field and the vote circles are drawn
flat on it in SVG and CSS, so they foreshorten for free.

Everything that stands up (buildings, trees, props, characters) is a billboard: a sprite placed at
its foot on the ground and rotated back by the same 50 degrees so it faces the camera. Because they
all live in one preserve-3d scene, the browser sorts them by depth. A toast walking behind the
Gossip Café disappears behind it with no z-index anywhere.

The camera is one transform on the scene. The host screen shows the whole town. A phone zooms in to
1.3 and follows its player, and on join it swoops down from the overview to your toast.

## How characters walk

Each toast is cut into three pieces at the line where the body meets the legs: the body, the left
leg and the right leg. The legs swing from the hip in CSS while the body bobs. Shadows are drawn
on the ground, not painted on the sprite, so they never swing.

## The loader

Every sprite is preloaded before the town shows. The loader is a hopping toast, the wordmark and a
plaque that fills as images decode. Animations wait for it, so the phone swoop starts on a town
that is fully there.

## Changing the town

1. Art: generate with [art-prompts.md](art-prompts.md), check with tools/art/asset-check.py, cut
   sheets with tools/art/cut-sheet.py, and save sprites to public/art as WebP.
2. Layout: edit tools/town/gen.py (positions are world units) and run bun run town.
3. A building that is a game also needs its circle in RINGS in src/room-state.ts.

## Waiting on art

- The windmill sails: the painted windmill has them baked in. With windmill-body.webp and
  windmill-sails.webp in public/art, gen.py swaps to a spinning version automatically. The hub
  position lives in assets/art/windmill-hub.json.
- Toastie Hall, so The Toasties has a building.
- Hat and spread layers, so the avatar builder can mix and match.
