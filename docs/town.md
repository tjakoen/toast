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

## Toasts and hats

A toast is a painted base (plain, butter, strawberry, chocolate, avocado, peanut) plus an optional
hat layer. tools/art/cut-toasts.py cuts a sheet of bases into body and legs and records where the
crown is; assets/art/hats.json says how wide each hat is and how far it sinks onto the crown. The
town and the avatar builder (public/avatar.html) both place hats from those two files, so a new
hat is one image and one line of JSON.

## Waiting on art

Nothing blocks the town right now. Next art worth making: faces (so a toast can look surprised
when it wins), holiday hats for the theme lobbies, and a back view for walking away from the
camera.
