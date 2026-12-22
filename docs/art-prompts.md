# TOAST art prompts

Dec 19, 2026 · @Tjakoen

One base prompt makes every TOAST sprite. Swap in a subject and a shadow line, attach a reference sheet, and run the result through `toast-asset-check.py` before it goes into the town. The rules here come from cutting the first three Gemini sheets: what made a sprite easy to use, and what had to be fixed by hand.

## Base prompt

Use this for a single sprite. Replace `[SUBJECT]` and `[SHADOW]` from the next section.

```
2.5D top-down cozy indie party game sprite of [SUBJECT], hand-painted storybook vector illustration style, 3/4 elevated orthographic game camera angle, crisp warm dark-brown ink outlines (never pure black), soft cel-shaded watercolor and gouache textures, warm golden-hour bakery color palette (toasted amber, buttery cream, sage green, terracotta, muted pastel accents), chunky rounded toy-like proportions, lit from the top left, [SHADOW], one item centered with generous empty space around it, exported as a true alpha PNG on a fully transparent background (no checkerboard, no white box), no text, no letters, no logos.
```

## Fill-ins by type

| Type | `[SHADOW]` | `[SUBJECT]` |
| --- | --- | --- |
| Building | subtle ambient occlusion and a soft contact shadow underneath | a cozy two-story \[name\] cottage with \[details\], warm glowing windows, one building per image, with a blank dark-wood sign plaque mounted flat on the front wall above the door |
| Character | no ground shadow | a cute anthropomorphic slice-of-toast character with \[spread\] and \[hat\], rosy cheeks, glossy dot eyes, simple dark-brown stick arms and legs, standing straight in front view, legs apart and parallel, arms held slightly away from the body |
| Avatar base | no ground shadow | a plain cute anthropomorphic slice-of-toast character with no spread and no hat, rosy cheeks, glossy dot eyes, simple dark-brown stick arms and legs, standing straight in front view, legs apart and parallel, arms held slightly away from the body |
| Cosmetic layer | no ground shadow | a single \[hat or spread\], on its own with no character, front view, sized to sit on top of a slice of toast |
| Prop | subtle ambient occlusion and a soft contact shadow underneath | an outdoor \[object\] with \[details\] |

Why the character rules: the town cuts each character above the legs to animate the walk, so legs need to stand apart, and it draws its own shadow on the ground. Buildings keep their painted shadow.

## Sprite sheets

For a batch, make two swaps in the base prompt:

1. Replace `sprite of [SUBJECT]` with `sprite sheet of [N] neatly spaced [CATEGORY ITEMS] arranged in a clean grid`.
2. Replace `one item centered with generous empty space around it` with `at least 80px of empty space around every item, nothing touching or overlapping`.

The spacing line matters. On the first building sheet, ten buildings sat close enough that the cutter saw seven pieces, and the two bunting strings overlapped.

## Keeping it consistent

- **Attach a reference sheet every time** and add `match the art style, line weight and palette of the reference image exactly`.
- **Generate characters on their own**, not on mixed sheets with buildings. Scale and pose stay steadier.
- **Check before it goes in.** Run the checker with the right kind:

```
python3 toast-asset-check.py new.png --kind character --ref sheet1.png sheet2.png sheet3.png
```

Kinds are `building`, `prop`, `character` and `sheet`. It grades transparency, warm outlines, colour mix, shadow, spacing and size. A PASS, or a WARN on palette alone, is fine to use. Single items often WARN on palette because one object can’t carry the whole sheet’s colour mix.

## Ready-to-use prompts

**Toastie Hall** (a building for The Toasties, which has no home in town yet). Vote here to play the awards game.

```
2.5D top-down cozy indie party game sprite of a small storybook award theater called Toastie Hall, a cream plaster front with warm wooden trim, a rounded red-and-gold striped canopy over twin wooden doors, a giant shiny golden toaster trophy with two slices popping out sitting on the roof peak, a row of warm marquee bulbs around the doorway, a short red carpet down the front steps with velvet rope posts, two potted bay trees, warm glowing windows, one building per image, with a blank dark-wood sign plaque mounted flat on the front wall above the canopy, hand-painted storybook vector illustration style, 3/4 elevated orthographic game camera angle, crisp warm dark-brown ink outlines (never pure black), soft cel-shaded watercolor and gouache textures, warm golden-hour bakery color palette (toasted amber, buttery cream, sage green, terracotta, muted pastel accents), chunky rounded toy-like proportions, lit from the top left, subtle ambient occlusion and a soft contact shadow underneath, one item centered with generous empty space around it, exported as a true alpha PNG on a fully transparent background (no checkerboard, no white box), no text, no letters, no logos. Match the art style, line weight and palette of the reference image exactly.
```

**Hat layers for the avatar builder** (lets players mix hats onto any toast).

```
2.5D top-down cozy indie party game sprite sheet of 8 neatly spaced hats arranged in a clean 4 by 2 grid, each on its own with no character, front view, sized to sit on top of a slice of toast: a white chef's toque, a blue knit beanie with a pompom, a gold party cone with a star tuft, a folded paper boat hat, a red-white-blue sweatband, a tiny tweed detective deerstalker, a witch hat with an orange band, a Santa hat, hand-painted storybook vector illustration style, 3/4 elevated orthographic game camera angle, crisp warm dark-brown ink outlines (never pure black), soft cel-shaded watercolor and gouache textures, warm golden-hour bakery color palette (toasted amber, buttery cream, sage green, terracotta, muted pastel accents), chunky rounded toy-like proportions, lit from the top left, no ground shadow, at least 80px of empty space around every item, nothing touching or overlapping, exported as a true alpha PNG on a fully transparent background (no checkerboard, no white box), no text, no letters, no logos. Match the art style, line weight and palette of the reference image exactly.
```

For the hats, attach the character sheet as the reference so the scale matches the toasts.

**Windmill in two parts** (so the sails can spin). Generate both with the buildings sheet attached as the reference.

The body, saved as windmill-body:

```
2.5D top-down cozy indie party game sprite of the same wooden windmill as in the reference image but with no sails at all, only the bare round wooden hub cap on the front of the cap roof, stone base, wooden balcony, flour sacks and a barrel at its foot, a blank dark-wood sign plaque on a post in front, hand-painted storybook vector illustration style, 3/4 elevated orthographic game camera angle, crisp warm dark-brown ink outlines (never pure black), soft cel-shaded watercolor and gouache textures, warm golden-hour bakery color palette (toasted amber, buttery cream, sage green, terracotta, muted pastel accents), chunky rounded toy-like proportions, lit from the top left, subtle ambient occlusion and a soft contact shadow underneath, one item centered with generous empty space around it, exported as a true alpha PNG on a fully transparent background (no checkerboard, no white box), no text, no letters, no logos. Match the art style, line weight and palette of the reference image exactly.
```

The sails, saved as windmill-sails:

```
flat front-on game sprite of four windmill sails in a perfect plus-sign cross, cream canvas stretched over wooden lattice frames, a round wooden hub exactly in the center of the image, the four arms equal length and perfectly symmetric so the sprite can spin around its center, square image, hand-painted storybook vector illustration style, crisp warm dark-brown ink outlines (never pure black), soft cel-shaded watercolor and gouache textures, warm golden-hour bakery color palette, lit from the top left, no ground shadow, exported as a true alpha PNG on a fully transparent background (no checkerboard, no white box), no text. Match the art style, line weight and palette of the reference image exactly.
```

Send both back and they drop into the town: the sails spin around the hub, which is set in assets/art/windmill-hub.json.

**Plain toast bases** (so the hats can go on any toast). Attach the character sheet as the reference.

```
2.5D top-down cozy indie party game sprite sheet of 6 neatly spaced cute anthropomorphic slice-of-toast characters arranged in a clean 3 by 2 grid, all exactly the same size, shape and pose as the toasts in the reference image, each with nothing on its head (no hat, no headphones, no headband, no accessories), rosy cheeks, glossy dot eyes, a small smile, simple dark-brown stick arms and legs, standing straight in front view, legs apart and parallel, arms held slightly away from the body; toppings: plain toast, melting butter pat, strawberry jam, chocolate spread, smashed avocado, peanut butter; hand-painted storybook vector illustration style, 3/4 elevated orthographic game camera angle, crisp warm dark-brown ink outlines (never pure black), soft cel-shaded watercolor and gouache textures, warm golden-hour bakery color palette (toasted amber, buttery cream, sage green, terracotta, muted pastel accents), chunky rounded toy-like proportions, lit from the top left, no ground shadow, at least 80px of empty space around every item, nothing touching or overlapping, exported as a true alpha PNG on a fully transparent background (no checkerboard, no white box), no text, no letters, no logos. Match the art style, line weight and palette of the reference image exactly.
```

## Seasonal props (Halloween and Christmas)

The seasonal props came from one transparent sheet, saved as assets/art/sheets/season-props.webp, drawn to match the town. Halloween is the top half and Christmas is the bottom half. Two full-town paintings sit beside it as the look to hit, not as game assets: assets/art/sheets/town-halloween.webp and assets/art/sheets/town-christmas.webp.

tools/art/cut-season.py cuts the sheet into one sprite per prop in public/art: season-pumpkins, season-pumpkin-patch, season-bat-bunting, season-lantern, season-cauldron, season-leaves, season-gravestone, season-snow-cap-a, season-snow-cap-b, season-snow-cap-c, season-wreath, season-lights, season-candy-lamp, season-snowman, season-gifts, season-arch and season-ice. It also cuts three cobweb corners (season-web-left, season-web-right, season-web-corner) that the town does not use yet, because the sheet draws a hard straight edge on them.

tools/art/recolor-plaque.py makes public/art/plaque-purple.webp from the brass plaque by moving the dark wood to purple and keeping the gold trim, for the Halloween HUD.

When asking for more season art, attach season-props.webp as the reference, ask for 80px of space around every piece, and keep the same outline weight and soft light as the sheet. Roof snow comes as three long caps with icicles, so one cap sprite fits any building by changing its width.

## Interiors (the rooms games are played in)

A room is made from a room pack: five pictures from the generator, then one cutting script and one JSON file (see room-kit.md). The bakery pack is the worked example, and its files are in assets/art/rooms/bakery. Attach the town reference sheet and, for every room after the first, the finished bakery backdrop, and add the line: match the art style, line weight and palette of the reference images exactly.

The shell is a straight-on stage set: a wooden box room seen from the front, back wall flat, side walls and floor in gentle perspective, beams across the ceiling. Toasts walk along the floor, so the floor is a clear, wide band at the bottom.

### 1. The empty shell (make it three times: large 16:9, medium 4:3, small portrait)

```
Cozy indie party game interior, [ROOM], an empty wooden stage set seen straight on from the front: flat back wall, side walls and floor in gentle perspective, timber beams across the ceiling, [WALL MATERIAL]. Hand-painted storybook vector illustration style, crisp warm dark-brown ink outlines (never pure black), soft cel-shaded watercolor and gouache textures, warm golden-hour bakery color palette (toasted amber, buttery cream, sage green, terracotta, muted pastel accents), lit from the top left. The room is completely empty: no furniture, no props, no lamps, no windows, no board, no characters, no text. The bottom quarter is a clear, level wooden floor. Full-bleed background, no transparency. Canvas [SHAPE: 2560 by 1440, or 2048 by 1536, or 1170 by 2532 portrait].
```

### 2. The props sheet (the things that stand on the floor and sit on counters)

```
Sprite sheet of [N] neatly spaced [ROOM] props arranged in a clean grid, each one a separate sprite seen straight on from the front: [LIST OF PROPS, with one or two surfaces a character could stand on, such as a counter, a step stool, a stack of crates]. 2.5D cozy indie party game style, hand-painted storybook vector illustration, crisp warm dark-brown ink outlines (never pure black), soft cel-shaded watercolor and gouache textures, warm golden-hour palette, lit from the top left, subtle soft contact shadow under each item. At least 80px of empty space around every item, nothing touching or overlapping. Exported as a true alpha PNG on a fully transparent background, no text, no letters, no logos.
```

Ask for counter pieces as separate end, middle and display-case modules that tile edge to edge, so one counter can be any length.

### 3. The board sheet (the game's writing surface)

```
Sprite sheet, straight-on front view, in the same style as the reference: one large [BOARD FIXTURE FOR THIS GAME] whose writing surface is a plain, unmarked, single flat colour with no text and no grain, its frame, corner hardware and hanging rings fully painted; below it a matching ledge or tray with [a few small items]; to the right two ceiling hooks, a vertical chain of four links, two separate single links and two S-hooks; below the board a blank ribbon plaque. At least 80px of empty space around every item. True alpha PNG on a transparent background, no text.
```

### 4. The effects sheet (the frames that move)

```
Animation sprite sheet in the same style: [FIRE OR LAMP] in 4 frames of one loop, same size and position, only the flames or flicker changing; a bed of embers; 4 frames of soft steam wisps drifting upward; [ROOM-SPECIFIC FX: a hanging lantern, a service bell at rest and ringing, a puff of dust motes]. Even spacing, at least 80px between items, true alpha PNG on a transparent background, no text.
```

### 5. The season passes

Send the finished backdrop and ask for a Halloween version (night, purple moonlight, cobwebs in the corners, leaves on the floor) and a Christmas version (warm glow, holly and pine garlands on the beams, nothing covering the board space). Send the window sprite and ask for night, Halloween and Christmas versions of it. Ask for a Halloween prop sheet and a Christmas prop sheet to match.

Keep the layout identical across seasons: the cutting script and the manifest assume the same room.

### Rooms for every game

Every room needs a board fixture that suits it, and the same warm palette. Props for waiting and for play are listed so the artist leaves visible places for them: they become stations a toast can use.

| Game | Building | Room | Board fixture (surface left blank) | Props around it |
| --- | --- | --- | --- | --- |
| Hot Takes | The Oven | the bakery floor | a slate chalkboard in a wood plaque frame, hung on chains | a bread window, a market counter with a brass bell, the big clay oven, flour sacks and a barrel |
| Category Clash | Town Hall | the council chamber | a tall painted ledger, a wide wooden board with a column rail | council benches along the wall, a clock, banners, a lectern rail |
| On the Scale | Market Scales | the market under the beams | a great brass balance hung from the beams, a cloth-covered pan as the writing surface | stalls with awnings, crates of fruit, rope and pulleys |
| Trivia | Library | the reading room | a standing lectern with a big open book, one blank page | tall bookshelves with ladders, a reading lamp, a globe |
| Clue Grid | Post Office | the sorting room | a wall of pigeonholes with a blank card in each | two parcel crates, a scale, a red post box, string and stamps |
| Sketchy | Icing Studio | the icing studio | a sugar-paste canvas on a wooden easel | a long piping table, stools, icing bags, a rack of biscuits |
| Who Said It | Gossip Café | the café | the menu chalkboard in a painted frame | small round tables, steaming cups, a coffee machine, hanging plants |
| Two Truths and a Lie | Gossip Café | the café stage corner | three blank cards pinned along a string | a single stool, a spotlight, armchairs, a small curtain |
| Top Answers | Bandstand | the bandstand | a big survey board with blank covered answer slots | a ring of music stands, bunting, a drum, a lantern string |
| Bad Answers | Crumb Club | the club back room | a ticket on a spike, a blank paper slip with two blank halves | candle-lit velvet booths, a small stage with a spotlight |
| Who Broke Prod | Cellar Door | the cellar | a night ledger, a dark blank book on a barrel-top stand | stacked barrels, one flickering lamp, stone steps, cobwebs |
| Estimate It | Windmill | the mill floor | a hanging scale made of sacks, with a blank tag | sacks stacked to the rafters, a grindstone, wooden gears |
| The Toasties | Toastie Hall | the grand hall | the programme on a stage curtain, a blank banner between curtains | a red carpet, a golden trophy, rows of seats, a chandelier |
| Name That Stack Trace | none yet | the back of the library | a corkboard with one blank torn page pinned to it | a shelf of torn-out pages, filing drawers, a green desk lamp |
| Commit Message Roulette | none yet | the club ledger room | a roulette wheel with blank slots, wall-mounted | a ledger desk, brass lamps, a velvet rope |
| Coding Race | none yet | the windmill loft | a task scroll unrolled across the beams | a row of desks, a belt of sacks, the sails seen through a round window |

Three rooms are shared. Who Said It and Two Truths and a Lie are two views of the same café, so generate the café once, then the stage corner as a second picture with the same tables and cups in the background. The library serves Trivia and, at its back, Name That Stack Trace. The windmill serves Estimate It on its floor and Coding Race in its loft. That makes 13 rooms for 16 games.

### Checking an interior

By eye, until the checker has an interior kind: the room is empty, the floor band is level and clear, nothing hangs where the board will go, and the line weight and palette match the town. Then run the cutting script, open /rooms/preview.html?room=<id> and walk a toast around: a platform that looks wrong shows up there at once.

## Blink overlays

Every toast body has a matching toast-<base>-blink.webp: a skin-coloured patch over each eye with a closed-lid curve. tools/art/blink.py finds the eyes in the body sprite and draws it, so a new toast base needs only the command python3 tools/art/blink.py followed by the base name. The town fades the overlay in for a fraction of a second every 4.6 seconds, each toast on its own beat.

## Town props

Delivered and cut by tools/art/cut-town-props.py: the forest strip, the leaves, puffs and rocks, the flags, the lanterns, signs and windsocks, and the back and side benches. The flags, windsocks and puffs and leaves are in the town now. The old base lantern and sign strips are not shipped; the seasonal hangers cover that role, and the side bench is not used yet. Still to paint: the forest-edge-left and forest-edge-right strips, if the faded patches are not enough.

The prompts that produced them:

The town now moves: the oven puffs, the fountain sprays, trees sway, bunting flutters and leaves drift, all by animating the sprites already there. Each of these sprites would look better painted for the job. Use the shared style line from the top of this file, a transparent background and 80px of space around each item, so the cutter separates them.

| Sprite | Prompt |
|---|---|
| bench-wood-back | The same wooden park bench as bench-wood, seen from behind at the same three-quarter angle, so the slatted backrest faces the viewer. Same wood, same line weight. |
| bench-iron-back | The same cast-iron and wood park bench as bench-iron, seen from behind at the same three-quarter angle. |
| bench-wood-side | The same wooden park bench seen from its left end, three-quarter angle, the seat running away from the viewer. |
| flag-townhall | A small cloth flag on a thin pole, in the town colors (cream with a toast emblem), flying to the right, three frames in a row: relaxed, half lifted, fully lifted. Sheet with 80px between frames. |
| flag-bakery | The same flag as a swallow-tailed pennant in warm red, three frames as above. |
| lantern-hanging | A hanging shop lantern on a short iron arm, glowing warm yellow, swung slightly left, centred, and slightly right, three frames in a row. |
| shop-sign-hanging | A small wooden hanging shop sign on two short chains, blank, three frames swinging left, centre, right. |
| windsock | A cream and red windsock on a pole, three frames from limp to full. |
| smoke-puff | A single soft cartoon smoke puff, cream-white with a faint grey underside, five sizes in a row from small to large. |
| leaf-drift | Six single falling leaves in greens and ochre, each rotated differently, 40px each, on a transparent sheet. |
| forest-edge-left, forest-edge-right | A dense painted forest edge seen from the town side, a vertical strip 600 wide by 1500 tall, with irregular tree heights, a few clearings, undergrowth at the base and no straight lines. It must tile vertically. |
| forest-edge-top | The same forest seen as a horizontal strip 2400 wide by 500 tall, deeper trees fading to haze at the top. It must tile horizontally. |
| cliff-rock | A grey mossy rock outcrop with ferns, three sizes, to break up the town border. |


## Seasonal town sheets

The extra seasonal town sheets live in assets/art/sheets/ as seasonal-*.png and are cut by tools/art/cut-seasonal.py. They cover Christmas and Halloween weather, hanging street props and flags, painted forest top/side strips, Valentine and Easter prop sheets, Valentine/Easter flag sheets, and the Valentine headband and Easter bunny-ears accessories.


## Animated town props

`assets/art/sheets/town-props-anim.png` and `fountain-anim.png` are cut by `tools/art/cut-town-anim.py` (`bun run art:town-anim`). They supply the swing A-frame and registered centre seat (the town swings the seat layer from its painted hook midpoint), swimming ducks as an A,B,C,B loop, centred pond ripples, the town hall clock face and hands, animated market scales, and the aligned four-frame fountain with its water arc, ripple, splash and empty basin sprites. The clock hands are rotated live by `public/town/town.js`.
