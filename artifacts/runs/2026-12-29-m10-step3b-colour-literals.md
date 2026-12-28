# M10 step 3b: the colour literal tail

Date: 2026-12-29. Plan: plans/m10-harden-the-vibe-code.md.

## What changed

- The literal counter treated space-separated black and white tints, such as rgb(0 0 0 / 0.35), as
  leaks, and counted HTML entities such as &#9881; as hex colours. Both are fixed in
  src/tokens.test.ts, which accounts for most of the drop from 403.
- 14 new fixed palette tokens in public/styles/toast.css (gold, gold-soft, brass, brass-deep,
  parchment, parchment-glow, parchment-warm, btn-green, btn-red, sun, butter-light, ash, stone,
  crust-mid). 59 literals in the stylesheets, the town and arena scripts and the town generators now
  use them, as var(token) in CSS and var(token, literal) elsewhere. Two more used existing tokens.
  The town pages were regenerated.
- The test header now states why the remaining literals stay: they are painted art (season props,
  the painted town scene, room lighting, particles and confetti), which looks the same in every UI
  theme, so a theme token would be wrong for them.

## Result

Literals counted: 275, down from 403, in the files named in src/tokens.test.ts, each capped exactly.
season.py holds 116, gen.py 44, room-kit.css 41, room.css 30, live.py 11. UI chrome is down to a
handful of one-off hover tints in modal.css and a few in town-core.js and town-hud.js.

Gates: bun run check clean, bun run test 405 pass 0 fail, e2e:town, e2e:game and a11y passed.

## How I know nothing changed visually

A screenshot comparison does not work here: two runs of the same tree differ on 64 of 69 screens
(animation, random positions), and the 5 stable screens did not change. Instead I resolved every
new token back to its value in each changed file and compared the text with the previous commit:
all 17 changed files are identical to the old text after resolution, and each token definition in
toast.css equals the literal it replaced. That proves the values, not that every page loads
toast.css; the stylesheets that use the plain var(token) form were checked to load with it.

## Not done

modal.css still holds a few hover tints (4 literals), and town-core.js, town-hud.js and
play-page.css hold a few one-offs. They are small enough to leave under the ceiling.
