---
id: m9-town-interiors
status: todo
track: town
depends: [m7-toast-town]
touches:
  - src/games.ts
  - public/town/
  - tools/town/
  - design/decisions/0010-games-play-inside-the-town-not-over-it.md
owner: ai
---

# Town interiors

Games stop being panels over the town and become rooms inside it, as the decision record in design/decisions/0010 describes.

## Steps

- [x] Camera move and threshold fade from the town into the winning building, with no screen swap. The camera glides to the winning circle in about 1.25 s, a doorway veil closes and opens, and a flag keeps later updates from cutting it short.
- [x] One interior scene as the template: the bakery for Hot Takes, with the counter, a chalkboard and the arena floor folded into it. Painted in CSS and one inline SVG (public/styles/room.css), not yet a painted sprite sheet.
- [x] The chalkboard as the host's setup surface, driven by the catalog's host controls. The lobby board shows the range and the lineup, and the host picks the mode and the rounds in drop-downs (configureHotTakes, the set_game message). The content pack is shown but not yet selectable, because only one pack exists.
- [ ] Waiting-room behavior for the bakery: walk, emote, shove, grab items, as the arena does today.
- [ ] Interior art for the next three buildings (library, post office, cellar) in the same style, with tools/art support for an interior kind.
- [ ] Crowd rendering: past a count, draw a few toasts and a number instead of every sprite, tested at 150 players in the playtest.
- [x] Lineups in the room: a game's head count becomes teams, heats or a spotlight through lineup() in src/games.ts, and the host sees the result before starting. Shown on the lobby chalkboard.
- [ ] The Appearance control and other settings move onto an object in the town, so no plain control sits over it.

## Gate

A 30-person session picks a game by walking, plays it in its room, and nobody sees a panel that does not belong in the world.
