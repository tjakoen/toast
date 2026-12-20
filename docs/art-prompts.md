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

The town is painted at a tilt. The rooms are not: a room is a flat, straight-on stage set, because toasts walk left and right along its floor and the game board hangs on its wall. One room is made three times, once per screen shape, with the board space moved to suit each one. The room's picture is a full background (no transparency), and the app puts the board text, the toasts and the stations on top of it.

### The three screen shapes

| Shape | Canvas | Used on | Board space | Floor strip |
| --- | --- | --- | --- | --- |
| Large | 2560 by 1440 (16:9) | the host's shared screen | centred, about 50 percent of the width and 50 percent of the height, in the upper middle | the bottom 22 percent |
| Medium | 2048 by 1536 (4:3) | tablets, small laptops | centred, about 64 percent of the width and 46 percent of the height | the bottom 24 percent |
| Small | 1170 by 2532 (portrait) | phones | nearly the full width (88 percent) and about 34 percent of the height, in the upper third | the bottom 26 percent |

On every shape the room's own things (shelves, window, lamp, props) sit around the board space and never in front of it, and the floor strip stays empty of anything tall, so toasts can walk its whole length.

### Interior prompt

Replace the square brackets. `[SHAPE]`, `[BOARD SPACE]` and `[FLOOR]` come from the table above, and `[ROOM]`, `[BOARD FIXTURE]` and `[PROPS]` from the room list below.

```
Flat 2D side-view stage set for a cozy indie party game: the inside of [ROOM], seen straight on from the front like the back wall of a dollhouse or a theatre set, no perspective tilt, no vanishing point. Hand-painted storybook vector illustration style, crisp warm dark-brown ink outlines (never pure black), soft cel-shaded watercolor and gouache textures, warm golden-hour bakery color palette (toasted amber, buttery cream, sage green, terracotta, muted pastel accents), chunky rounded toy-like proportions, lit from the top left, matching the art style, line weight and palette of the attached reference image exactly. Canvas [SHAPE]. In the [BOARD SPACE] hangs [BOARD FIXTURE]: its frame, hooks or stand are fully painted, but its writing surface is one flat, plain, unmarked colour with no text, no grain and no objects on it, because the game draws on it later. Around the board, arranged so nothing overlaps it: [PROPS]. Along the bottom [FLOOR] is a clear, level floor strip in one continuous material with a visible skirting line at its top edge and nothing standing on it, so characters can walk along it. Full-bleed background with no transparency, no characters, no people, no animals, no text, no letters, no numbers, no logos, no watermark.
```

Make the three shapes in one sitting, from the same prompt, changing only `[SHAPE]`, `[BOARD SPACE]` and `[FLOOR]`, and attach the large image as an extra reference when making the medium and small ones so the room stays the same room.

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

The asset checker has no interior kind yet, and the room art is not in the app yet. Until it is, check each picture by eye: the board space is one flat colour with no marks, the floor strip is level and empty, nothing sits in front of the board, and the line weight and palette match the town. The app will read the board space and floor positions from the table above.
