# Snow contrast and stacked name tags

## What changed
- Winter ground is frosty green, the season wash is lighter and vote circles are wood coloured.
- Overlapping name tags lift above each other.

## Gate output
```
 429 pass
 0 fail
69 screens, 0 findings
e2e:town: E2E town passed: room MJTW
e2e:labels: 
a11y: Accessibility audit passed.
```

## Diffstat
```
 public/town/host.html       |  6 ++++--
 public/town/phone.html      |  6 ++++--
 public/town/town-scene.html |  6 ++++--
 public/town/town-view.js    | 21 +++++++++++++++++++++
 public/town/town-walk.js    |  4 +++-
 src/tokens.test.ts          |  2 +-
 tools/town/season.py        |  6 ++++--
 7 files changed, 41 insertions(+), 10 deletions(-)
```

The screenshot run happened before the four-row cap on lifted names.

touched: tools/town/season.py, public/town (town-view, town-walk, regenerated pages), src/tokens.test.ts, design/decisions/0040, this report and screenshots
scope: winter contrast and name tags
verifiedBy: none, no second reader
unpushed: 1
doctor: 0 failing at session start

## Screens
- Host town: 2026-12-30-snow-and-tags-host.png
- Phone town: 2026-12-30-snow-and-tags-phone.png

## Not done
- Frame time with a large crowd was not measured with the tag spreading on.
- Shared screen leftovers and the landing page. The phone town title is cut off.
