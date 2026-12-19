---
id: m7-toast-town
status: doing
track: town
depends: [m1-rooms]
touches:
  - public/town/
  - tools/town/gen.py
  - public/art/
  - design/decisions/0003-painted-sprites-in-a-css-3d-town.md
owner: ai
---

# Toast Town

The walkable lobby: painted sprites on a CSS 3D ground, voting by standing in a building's circle, emotes, and a phone camera that follows its player.

## Steps

- [x] Cut the first three sprite sheets into sprites (tools/art).
- [x] Host and phone prototypes in public/town with a real preloader.
- [x] Voting rules: circles, leader, tie order (room-state.ts).
- [ ] Spinning windmill: needs windmill-body and windmill-sails art (docs/art-prompts.md).
- [ ] Toastie Hall building for The Toasties.
- [ ] Hat and spread layers for the avatar builder.
- [ ] Move the prototype's colors onto the toast.css tokens (it hardcodes them today).
- [ ] Wire the prototype to the room socket.

## Gate

A 16-person session picks a game by walking, and nobody needs it explained.
