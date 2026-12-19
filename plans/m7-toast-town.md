---
id: m7-toast-town
status: doing
track: town
depends: [m1-rooms]
touches:
  - public/town/
  - tools/town/gen.py
  - tools/town/season.py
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
- [x] Spinning windmill from split body and sails art.
- [x] Toastie Hall building and circle for The Toasties.
- [x] Eight hat layers cut (public/art/hat-*.webp).
- [x] Six plain toast bases cut into walkable parts (tools/art/cut-toasts.py).
- [x] Hats layer onto any toast, placed by assets/art/hats.json; town toasts now use them.
- [x] Avatar builder prototype (public/avatar.html).
- [x] Halloween and Christmas seasons in the town: ground, props, tint, falling leaves or snow and a plaque tint, switched by the stage's data-season attribute or ?season= on the page (tools/town/season.py).
- [x] Set data-season from the room's theme when the town is wired to the room socket.
- [x] Season hats: every toast with a hat anchor wears a Santa hat at Christmas or a witch hat at Halloween, replacing its normal hat (Ana keeps her painted headphones).
- [x] The town HUD colors read the toast.css tokens (trim, wood edge, glow, matcha, jam) with the old values as fallbacks; the ink and accent stay fixed because the HUD plaques are wood in every color scheme.
- [x] Wire the prototype to the room socket.

## Gate

A 16-person session picks a game by walking, and nobody needs it explained.
