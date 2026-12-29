# Landing page and shared screen

## What changed
- The landing page is the town with one plaque: Host, Join and Build your toast.
- The shared screen shows no key hints, and the countdown sits on the board.

## Gate output
```
$ tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.test.json && tsc --noEmit -p tsconfig.integration.json
 429 pass
 0 fail
69 screens, 0 findings
a11y: Accessibility audit passed.
e2e:trivia: E2E Trivia passed: room SVQJ
e2e:game: E2E game passed: room TWJT
e2e:town: E2E town passed: room RSJM
```

## Diffstat
```
 public/index.html        | 44 ++++++++------------------------------------
 public/styles/bakery.css | 40 ++++++++++++++--------------------------
 public/styles/room.css   |  3 +++
 public/town/clock.js     |  5 +++++
 4 files changed, 30 insertions(+), 62 deletions(-)
```

touched: public/index.html, public/styles/{bakery,room}.css, public/town/clock.js, public/art/landing-town.webp, design/decisions/0041, this report and screenshots
scope: items 7 and 8 of the look review
verifiedBy: none, no second reader
unpushed: 1
doctor: 0 failing at session start

## Screens
- Landing: 2026-12-30-landing-and-board-landing.png
- Board: 2026-12-30-landing-and-board-board.png
- Host and phone town: the matching -host and -phone files

## Not done
- The board text was not enlarged: it is already as large as fits.
- The cut-off title on the phone town screen.
