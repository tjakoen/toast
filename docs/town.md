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

## The live town

The prototype pages (public/town/host.html and phone.html) are still generated, but the game
itself uses a second build of the same scene. bun run town writes public/town/town-scene.html, the
scene with no people in it and a JSON block of metadata (world size, circles, footprints, sprite
URL templates). public/town/town.js (the entry of the town modules listed below) loads it into a shadow root on the host and phone pages, so the
scene's styles never touch the page and the file caches like any other asset.

The room sends the people. Every state change carries a small hidden fragment, townState in
src/fragments.ts: one entry per player (place, toast, emote) and one count per circle, plus the
phase, the vote clock in the server's time and the leader. town.js watches for it, draws each toast
from the metadata, walks it to its new place and faces it the way it moves. Outside the town phase
the fragment carries only the phase, so a game screen pays nothing for it.

A phone walks by itself first and tells the room second. The joystick and the keys (arrows or
WASD, J or space to hop, H to wave, C to cheer), or tap the ground to walk there move your own toast at once, town.js sends the new
place every 90 ms, and the room checks it with the rules in room-state.ts: it clamps to the map,
caps the step, and slides along the building footprints. If the room puts you somewhere else by
more than 220 units, your toast snaps there. The room tells screens about walking at most every
90 ms and writes to storage at most every 3 seconds, so a full room does not flood the Durable
Object. The host starts the vote from the tray; an alarm closes it, and the leading playable game
starts. When a game ends everyone is put back on the plaza.

One file feeds both sides of the map. src/town-map.json holds the circles, the footprints and the
avatar lists. room-state.ts reads it for the rules and tools/town/gen.py reads it for the scene,
and the generator refuses to build if the two disagree with assets/art/chars.json.

There is no database. A browser remembers its name, its toast, its player id and the last town it
saw in localStorage, and public/_headers lets the browser keep the art for a week. The room's own
Durable Object storage is the only server state, and it already existed.

Debug views: ?season=halloween or ?season=christmas, and ?blocks draws the footprints. The prototype pages (public/town/host.html and phone.html) now redirect to the real host and phone pages; add ?demo to see the prototype with its fake townsfolk.

## The arena under a game

While a game runs the town is gone, so a strip at the bottom of the host screen and every phone
becomes a side-view arena. Toasts run, jump between three wooden platforms, punch each other, and
pick up items from five gift spots: jam splats nearby toasts away, butter slides you forward. A
punch dazes the toast it hits for 0.8 seconds and knocks it back. None of it touches the game's
score; it is for the people waiting on everyone else's answers.

The rules are src/arena.ts (pure, tested). The room sends the places in a hidden arena-state
fragment, the same way as the town, and public/town/arena.js draws it. A phone moves its own toast
at once and the room keeps the limits: the floor plan, the step size, the punch cooldown. On a
phone the strip zooms in and follows your toast; on the host it shows the whole floor.

Controls: A D or the arrow keys run, W, the up arrow or space jump, F or J punch, E or K use an
item. On a touch screen the strip has buttons. Keys are ignored while you type in a field.

## Roof snow

The Christmas snow is not a sticker. tools/art/snow-roof.py reads each building's sprite, finds the
top edge of the painted pixels in every column and lays a scalloped layer of snow just under it, so
it follows the real roof, chimneys and gables. It writes public/art/season-snow-<building>.webp, the
same size as the building, and the season layer in tools/town/season.py places it over the building.
When a building sprite changes, run the script for it and then bun run town.

## Changing the town

1. Art: generate with [art-prompts.md](art-prompts.md), check with tools/art/asset-check.py, cut
   sheets with tools/art/cut-sheet.py, and save sprites to public/art as WebP.
2. Layout: edit tools/town/gen.py (positions are world units) and src/town-map.json, then run bun run town.
3. A building that is a game also needs its circle and its footprint in src/town-map.json, then run bun run town again. Only games in PLAYABLE (room-state.ts) can start; the other circles show "soon".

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

## Camera

The town camera has four modes. Follow is the phone's: it eases in to your toast and keeps it a little below centre. Frame is the host's: it zooms to fit every toast with padding, clamped between the whole-town zoom and a close-up. Map is frame with the clamp removed, so the whole town shows, and the Map button or the M key toggles it. Cinema is the glide through a building's door. The maths for follow, frame and the room's letterbox lives in public/town/camera.js and is tested in src/camera.test.ts.

## Modals

Every panel that asks something of a player uses one modal: a dim backdrop, a centred cream card with a wood border and a gold ring, a title, a round close button where closing is allowed, and one primary button. The page's version is public/styles/modal.css (classes tm, tm-card, tm-row, tm-primary, tm-secondary, tm-x); the town map draws the same card with the same numbers inside the town's own shadow DOM. The toast editor, the host vote, the new-host prompt and the town map all use it, so a new panel adds the classes and never restyles them. Panels that sit inside the page's pointer-events: none layer must set pointer-events: auto, or taps fall through to the town.

## Sound and help

Sound is synthesized in the browser by public/town/sfx.js: a few oscillator notes and bursts of noise, no audio files. The audio context starts on the first tap, and the mute choice is kept per device in localStorage under toast:mute. Every sound has a visible twin, so a muted or blocked phone loses nothing. Tapping the title plank in the town HUD opens the How to play card, which also holds the Sound switch. The card opens by itself once per device, after the town has loaded.

## Life in the town

Ambient motion is CSS on the sprites' img elements, never on the placement element, so a sprite never shifts. Trees sway, bushes and the wheat rustle, bunting flutters, the swing seat swings in a smooth pendulum from its painted hooks while the A-frame stays planted, the fountain plays a slow aligned four-frame water loop with droplets and ripples, the oven puffs from its chimney and a few leaves drift across the screen. All of it stops under prefers-reduced-motion. The forest apron is part of the live town, so the town stands in woods and hills instead of a void. Every town image and CSS strip background is eager and decoded before the loader clears, including hidden seasonal layers, so switching theme or joining a room never flashes unpainted art.

A toast that walks behind a building is drawn over it, see-through and outlined, so it is never lost. The town checks this about ten times a second.

Benches are listed in tools/town/gen.py and sent to the client in the scene meta. Next to a bench, the A button becomes Sit: the toast walks to the bench and sits until it moves, and the room shows the sit to everyone as an emote.

A walking step is one full cycle of the legs and the body that starts and ends at rest. A toast that stops finishes its current step before it goes idle, so the legs never snap. A toast that stands behind scenery gets a flat x-ray copy in an overlay above the town; because it is a flat overlay it keeps its size, and it works for any sprite at least 70 world units wide, not only buildings.

The painted forest (public/art/forest-top and forest-patch) surrounds the town: two rows to the north, one to the south and faded patches down both sides. The edges are faded in the sprite itself, not with CSS masks, because a mask costs a compositing layer each and the first attempt dropped the ground on a busy machine. Flags, windsocks and the other animated props are four-frame strips played by CSS steps(); tools/art/cut-town-props.py and tools/art/cut-seasonal.py cut them from the painted sheets. Three-frame painted sets are ordered A,B,C,B and keep their pole or bracket anchored on the left edge so they sway instead of jumping.

## The client modules

The town client is a set of ES modules in public/town/, loaded by one module script tag on the host
and phone pages. Each file is under 400 lines (src/town-files.test.ts keeps it so). Values that change
after load live on S in town-state.js, because a module cannot assign another module's variable.

| File | Job |
|---|---|
| town.js | Entry: the cached snapshot, boot, and listening for the room |
| town-core.js | Constants, the shadow root and the shared HUD stylesheet |
| town-state.js | The shared mutable state object S |
| town-avatars.js | Draws a toast from the scene metadata |
| town-people.js | The toasts in town and the vote circles |
| town-sync.js | Reads the room fragment and applies it, plus the door fade and confetti |
| town-view.js | The camera: fit, follow and apply |
| town-walk.js | A phone's own walking and the frame loop |
| town-hud.js | The clock, plaques and the help, map and settings sheets |

The arena strip under every game follows the same shape, with its own state object in arena-state.js:

| File | Job |
|---|---|
| arena.js | Entry: builds the strip, loads the room, wires the keyboard, the pad, full screen and the room fragment |
| arena-core.js | Constants and the shared handles (mount, role, the people map, your own toast) |
| arena-state.js | The arena's shared mutable state object S |
| arena-room.js | Loads a room scene, reads the room fragment and applies it |
| arena-fx.js | Particles, shake, flash and station and emote effects |
| arena-play.js | Your own toast: ground, sending your place, the frame loop |
| arena-input.js | Punch and use-item actions |
| arena-fit.js | Shrinks the host board text to fit the slate |
