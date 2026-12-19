# Run: Toast Town as a live game loop

Date: 2026-12-19. Plan: chat-2026-12-19-ed47bb82-3, which also moves m7-toast-town forward.

## The ask

Wire the painted town to the room socket and make a working loop, on a static page, with no new
database. The loop: a host opens a room, phones join with a name and a toast they picked, everyone
walks the town, they stand in a building's circle to vote, the host's clock runs out, the winning
game starts, the game ends, and everyone is back in town.

No new database means this: the browser keeps its name, toast, player id and last town in
localStorage, public/_headers lets it keep the art for a week, and the room's existing Durable
Object storage is the only server state.

## What changed

- Rules (src/room-state.ts, tested): walking with a step cap and sliding along building footprints,
  hop, wave and cheer, avatar validation, the timed town vote (open, skip, close on the clock),
  the leading playable game starting, and everyone put back on the plaza when a game ends.
- Room (src/room.ts): walk, jump, emote, town_open and town_skip messages, a vote alarm, walking
  broadcast at most every 90 ms, storage written at most every 3 seconds.
- Fragments (src/fragments.ts, tested): the hidden townState fragment and a compact host tray with
  a vote length.
- Map (src/town-map.json): one file for circles, footprints and avatar lists, read by the rules and
  by the generator.
- Scene (tools/town/live.py, gen.py): public/town/town-scene.html, a people-free scene with its
  metadata.
- Client (public/town/town.js): shadow-root scene, toast drawing from metadata, walking, facing,
  emotes, a follow camera with a swoop, joystick and keys, a jump sheet, a minimap, the clock, the
  pick banner, season hats from the room theme, and a localStorage snapshot.
- Pages (public/host.html, public/play.html): the town replaces the panels while the phase is town,
  and the join screen has a toast picker.
- Cache (public/_headers): the art for a week, the scene and script for five minutes.
- Fixed on the way: hats were clipped to the sprite box, so the beanie lost its top.

## Gates (verbatim)

```
$ tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.test.json
(no output, exit 0)

 126 pass
 0 fail
 520 expect() calls
Ran 126 tests across 3 files. [2.61s]

14 plans, 0 problems
OK

24 pages, 0 problems
OK

Total Upload: 114.73 KiB / gzip: 29.88 KiB
--dry-run: exiting now.
```

## Seen in a browser

A host and two phones on wrangler dev, with the screenshots in
[2026-12-19-town-live](2026-12-19-town-live/):

- Phones join from the toast picker and appear in the town with their toast and hat.
- A phone walks with the keyboard, the toast faces the way it moves and the follow camera tracks it
  (a-start.png, a-walk.png).
- Both phones jumped into The Oven's circle, the host ribbon said "The Oven leads, 2 of 2" and the
  clock counted down (h-vote.png, a-vote.png).
- The clock ran out and the host moved to the Hot Takes lobby with both players in it (h-picked.png).

## Not done, and not verified

- bun run e2e:town is written and type-checked, but it did not finish a full pass. During the last
  hours the laptop's load average sat at 300 to 380 (Claude, WindowServer and a virtual machine, none
  started here), so every wrangler dev request and every page was very slow and the script timed out in
  the join and walk steps. Run it on a quiet machine before trusting the loop end to end.
- The end of the loop is covered by unit tests only: finishing a Hot Takes game and landing back in
  town with players respawned on the plaza. It has not been watched in a browser.
- bun run e2e:game still expects the old panel flow and was not re-run or updated.
- The building footprints in src/town-map.json are first guesses. Open the town with ?blocks and
  adjust them.
- Walking speed was only seen on a loaded machine, where the per-frame step is clamped, so it looked
  slow. Check how it feels on a normal one.
- Only Hot Takes is playable, so every other circle shows "soon". Toasts with painted accessories
  take no hat.
- Not checked: tablet and laptop widths, dark mode, and the oven, christmas and halloween themes
  chosen from the host.
- Nothing is pushed.

## What needs human eyes

1. Run bun run e2e:town on a quiet machine.
2. Play a room with a phone: does walking feel right, and do the footprints stop you where a
   building looks solid?
3. Look at the host screen at a projector size.
