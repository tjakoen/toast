# Phone town title

## What changed
- The title button is taller with a thinner frame and uses the Redaction face.
- Narrow phones get a smaller map button; at 320px "My toast" shows its pencil only.

## Gate output
```
 429 pass
 0 fail
e2e:town: E2E town passed: room WQKB
a11y: Accessibility audit passed.
```

## Diffstat
```
 public/town/town-core.js | 5 +++++
 public/town/town-hud.js  | 2 +-
 2 files changed, 6 insertions(+), 1 deletion(-)
```

touched: public/town/{town-core,town-hud}.js, this report and its screenshot
scope: the clipped phone title
verifiedBy: none, no second reader
unpushed: 1
doctor: 0 failing at session start

## Screens
- 320, 360 and 390 px headers: 2026-12-30-phone-title.png

## What needs human eyes
- At 320px the question mark sits against the frame and the vote line ends in an ellipsis.
