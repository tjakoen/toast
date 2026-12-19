---
title: Halloween and Christmas for Toast Town
date: 2026-12-19
plan: chat-2026-12-19-ed47bb82-2
status: done
lane: gated
gates: pass
scope: [tools/, public/, assets/, docs/, design/, plans/, artifacts/]
verifiedBy: Playwright screenshots of the host and phone town in all three states, Bun tests, and a side-by-side read against the owner's references
---

# Halloween and Christmas for Toast Town

The owner supplied a Halloween scene, a Christmas scene and a sheet of seasonal props. The town now has both seasons, and the default town is unchanged.

## What changed

- The prop sheet is saved as assets/art/sheets/season-props.webp and cut into 20 sprites in public/art by tools/art/cut-season.py. The two town paintings are saved beside it as the look to match. They are not used as backdrops.
- tools/town/season.py is the season layer: ground colors by CSS variable, sprite props in world units, a tint, falling particles and a plaque tint. gen.py calls it and tags the trees so winter can frost them.
- A season switches on the stage's data-season attribute. The town pages read it from the address today, as in town/host.html?season=halloween or ?season=christmas, and the room socket can set the same attribute in M7.
- Christmas: snowy ground and a frozen pond, snow caps on nine roofs, candy cane lamps, wreaths, lights, gifts, two snowmen, a garland arch over the south path, falling snow, a cold tint.
- Halloween: dusk ground and a purple pond, lanterns on the lamp posts, jack-o-lanterns, pumpkin patches, leaf piles, a cauldron, a gravestone, bat bunting, falling leaves, a purple tint, purple glow on the vote circles, and a purple HUD plaque made by tools/art/recolor-plaque.py.
- Decision 0006 records why a season is a layer and not a repainted town. docs/art-prompts.md, plans/m7-toast-town.md and CLAUDE.md are synced.

## Gate output

```text
bun run check: exit 0
bun test: 106 pass, 0 fail
bunx proof check: 13 plans, 0 problems
bunx pantry check: 24 pages, 0 problems
bunx wrangler deploy --dry-run: Total Upload 103.65 KiB, gzip 26.83 KiB
tools/art/asset-check.py on season-props.webp: PASS alpha, outline, palette, shadow and size; WARN 21 pieces, some closer than 16px
tools/art/asset-check.py on three cut sprites: PASS except WARN size (346px long edge, want 420+) and WARN shadow
```

Screenshots are in artifacts/runs/2026-12-19-seasons/: host and phone, for the default town, Halloween and Christmas. The default town matches the earlier build by eye.

## Not done

- Seasonal hats. The references show Santa hats and scarves, and witch hats, on the toasts. The hat sprites exist (hat-santa, hat-witch), but swapping them by season is not built. It is a step in plans/m7-toast-town.md.
- The town does not read the room's theme yet, because it is not wired to the room socket. A host picking Christmas in the lobby will not change the town until that wiring lands.
- The three cobweb sprites are cut but unused, because the sheet draws a hard straight edge on them.
- Roof snow is hand placed. Each cap sits by eye on its building, and the Town Hall cap rides the clock tower, not the main roof.
- docs/exports/art-prompts.pdf is now behind docs/art-prompts.md. I did not regenerate it.
- Only the HUD plaques change color for Halloween. The wooden name tags and hints are recolored, but the brass sign plates on the buildings are not.
- No contrast scan or reduced motion check in a browser. The particles are switched off by the reduced motion rule in the CSS.
- Python needs NumPy and SciPy for the art tools. The system Python here lacks them, so I used a throwaway virtualenv in the scratch folder. Nothing was installed system wide.

## Needs your eyes

- Whether the Halloween tint is dark enough. Your reference is brighter and more purple. Mine keeps the town readable on a screen share.
- Whether the Town Hall snow should move off the clock tower onto the main roof.
- Whether the Christmas ground is too pale next to the buildings. The field and the path still show their green and tan.

## Follow-up: season hats

Every toast with a hat anchor now wears the season's hat: a Santa hat at Christmas and a witch hat at Halloween. The hat replaces the toast's normal hat while a season is on, and the default town is unchanged. gen.py adds both season hats to each toast and season.py shows the right one by the stage's data-season attribute. Ana keeps her painted headphones because her sprite has no hat anchor, so she wears no season hat. Screenshots in artifacts/runs/2026-12-19-seasons/ were retaken with the hats.
