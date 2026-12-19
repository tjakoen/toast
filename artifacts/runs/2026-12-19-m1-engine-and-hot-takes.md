---
title: M1 engine, reconnect and a full Hot Takes session
date: 2026-12-19
plan: m1-rooms
status: partial
lane: gated
branch: main
scope:
  - src/
  - public/
  - tools/
  - plans/
  - design/
  - docs/
  - CLAUDE.md
  - artifacts/
touched:
  - tools/e2e-counter.ts
  - tools/e2e-game.ts
  - src/hot-takes.ts
  - src/room-state.ts
  - src/room-state.test.ts
  - src/fragments.ts
  - src/fragments.test.ts
  - src/room.ts
  - public/host.html
  - public/play.html
  - public/index.html
  - plans/m0-spike.md
  - plans/m1-rooms.md
  - PLAN.md
  - design/requirements.yaml
  - design/architecture.yaml
  - design/decisions/0006-host-screen-key.md
  - CLAUDE.md
  - docs/HANDOFF.md
  - artifacts/runs/2026-12-19-m1-hot-takes-host.png
  - artifacts/runs/2026-12-19-m1-hot-takes-phone.png
gates: pass
diffstat: 23 files changed, 2240 insertions(+), 77 deletions(-) before this evidence commit
unpushed: 6 before this report plus this report | push is owner-gated
verifiedBy: local type check, unit tests, plan and docs checks, and both browser suites against Wrangler dev
doctor: 20 checks, 0 failing, 1 due; AGENTS.md symlink warning remains
---

# M1 engine, reconnect and a full Hot Takes session

The first open M0 step was proving the counter screen on 20 phones. That is now checked with 20
real browser pages, so the M0 gate is proven locally and its first deploy step moved to M1,
waiting on Tjakoen's yes. M1 then added the pure phase machine, reconnect by player id, scoring
for Classic Hot Takes and Split Decision, a host screen and a phone screen, and a browser check
that plays a whole session.

## What changed

- `tools/e2e-counter.ts` and `bun run e2e:counter` start `wrangler dev` and drive 20 headless
  browser pages through the real htmx ws extension: every phone joins, all 20 bump once, every
  page swaps in the new count and a hostile name stays escaped. M0 is marked done in its plan
  and `PLAN.md`, with the deploy step moved to M1.
- `src/hot-takes.ts` holds twelve bundled Classic takes until MILL content packs land in M2.
- `src/room-state.ts` adds the `lobby`, `prompt`, `answer`, `reveal` and `score` phases for Hot
  Takes, host-only advance through the room's reserved host key, Split Decision's rotating
  author, author submission, voting rules, scoring, session scores, and `disconnect` so a
  refresh keeps a player's seat and score by player id. Start, advance, take and vote actions
  carry the expected room game count, phase, round and game serial, so a delayed action cannot
  start or score in a later game. Split Decision rotation keeps the roster slot when an earlier
  writer drops and steps to the next online player instead of skipping them. Player, vote and
  point lookups only read own properties, Split Decision author points keep the exact formula
  and the screen shows at most one decimal.
- `src/fragments.ts` renders the host and phone stage fragments with escaping and with private
  phone views: no tally or other players' votes before reveal. The host screen gets the counts,
  bars, points and leaderboard. Stage forms carry the expected phase, round and game serial;
  Split Decision shows waiting when nobody online can write, and error updates swap the error
  line's inner HTML so the node stays in place.
- `src/worker.ts` and `src/room.ts` mint the room code and host key together on `POST /api/rooms`
  and reserve the key in the room's Durable Object; a socket to a code that was never created is
  refused with a 404 instead of opening a hostless lobby. The room pushes per-surface fragments,
  authorises host and start actions by the reserved key and room game count, withholds host
  views from unproven host sockets, binds a player id only after a valid join, revokes older
  sockets on refresh and skips revoked sockets for pushes, actions and close handling.
- `public/host.html` creates a room from its button, stores the host key in `localStorage` per
  room code, reopens only rooms this browser created and claims the key before showing controls.
  `public/play.html` joins, votes, writes Split Decision takes and auto-rejoins from a saved id
  and name; a failed join or rejected automatic reconnect brings the form back, while an error
  after joining keeps the game stage.
- `design/decisions/0006-host-screen-key.md` records the host-key decision at room creation;
  `design/requirements.yaml` traces host controls, the host-screen key, reconnect, scoring and
  private views to tests; `design/architecture.yaml`, `docs/HANDOFF.md`, `CLAUDE.md` and
  `plans/m1-rooms.md` describe the built flow and the remaining deploy gate.
- Independent reviews found and fixed hardening issues before this run closed: the first
  review covered the engine and pages, then two re-checks added host-key reservation at room
  creation, refused unknown rooms, revoked older sockets without fallback actions, carried a
  monotonic game serial through start, advance, take and vote actions, kept Split Decision
  rotation slots when a writer drops, showed waiting instead of ending the game when nobody is
  online, used own-property lookups for votes and points, and made the phone reconnect and
  error states recover without hiding the join form or leaving the game screen.
- `tools/e2e-game.ts` and `bun run e2e:game` create a room from the host screen and play five
  Classic rounds and six Split Decision rounds with three phones, refreshing a phone and the
  host mid-game. It also checks an unknown room code, a failed duplicate join, a rejected action
  after joining, a rejected automatic reconnect and its recovery, a second browser without the
  key, a second host screen with a wrong key, the create button from a keyless host link, and a
  delayed start from the first game. The phone and counter both explain an unknown room code
  and leave the field editable. The counter browser test creates its room from the page
  before loading 20 phones.

## Gate output

The PANTRY claim expired during the handoff. PANTRY refused to release the expired claim
and to reclaim the plan while it is in progress. M1 remains open for the first deploy and
the live team session. Deploy and push both await Tjakoen's approval.

`bun run check`:

```
$ tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.test.json
```

`bun test`:

```
bun test v1.3.14 (0d9b296a)

 105 pass
 0 fail
 442 expect() calls
Ran 105 tests across 3 files. [74.00ms]
```

`bunx proof check`:

```
11 plans, 0 problems
OK
```

`bunx pantry check`:

```
24 pages, 0 problems
OK
```

`bun run e2e:game`:

```
$ bun run tools/e2e-game.ts
ok a mistyped room code has no joinable room
ok a mistyped room code on a phone shows the code form
ok a mistyped room code on a phone does not open the room
ok a mistyped room code stays in the code field
ok host and 3 phones joined room DRZT
ok a failed join explains why and brings the form back
ok a rejected action after joining shows the error and keeps the game screen
ok a rejected automatic rejoin after joining brings the join form back
ok joining again after a rejected reconnect restores the game screen
ok a second browser without the room key cannot open the host screen
ok the create room button works from a host link without the key
ok a second host screen with a wrong key is refused the host controls
ok classic round 1 prompt reached host and phones
ok phone and host refresh keep the round and seats
ok minority voter Carla has 150 after round 1
ok after five classic rounds Ana has 500 (5 x majority +100)
ok a delayed start from the first game is refused
ok Ben refreshed mid-game and kept his 1000 points
ok Split Decision added 1000: author 300 twice, voter 100 four times
ok no page errors (none)
E2E game passed: room DRZT
```

`bun run e2e:counter`:

```
$ bun run tools/e2e-counter.ts
ok the counter keeps the code form for a room that does not exist
ok the counter does not open a room that does not exist
ok the counter leaves the bad code in the field to fix
ok 20 pages loaded at /counter.html?code=XZMQ
ok every page lists 20 players after all joined
ok the hostile name is shown as text, not HTML
ok after 19 phones bumped, all pages show 19
ok after all 20 phones bumped, every page shows 20
ok every page shows the hostile name escaped in the last-bumped line
ok a reloaded page receives the current counter on connect
ok no page errors (none)
E2E counter passed: 20 phones, room XZMQ
```

Screenshots from the browser session: `artifacts/runs/2026-12-19-m1-hot-takes-host.png` and
`artifacts/runs/2026-12-19-m1-hot-takes-phone.png`.

## What was not done

- `wrangler deploy` was not run. The first deploy is still owner-gated and was deliberately
  left open in M1.
- M1's gate was proven locally with three phones and the host screen, not in a live session
  with the team on a deployed URL, which still waits on the deploy.
- Phase timers and auto-advance are not built yet; the host advances phases explicitly. This
  was not one of M1's listed steps.
- `plans/adopt-grain-dashboard-v1.md` and `plans/adopt-grain-native-pwa-v1.md` remain
  untracked and were not touched.
- The M0 audit's two carried should-fix engine-parity items stay carried for the upstream BATCH
  return.

## What needs human eyes

- Tjakoen's yes for `bunx wrangler deploy`, then a live Hot Takes session with the team for the
  M1 gate.
- Tjakoen's yes for pushing the local commits to GitHub.
- The host key lives in the browser that created the room: moving the host screen to another
  browser, or clearing that browser's storage mid-session, loses the controls until a later
  milestone adds sharing or accounts.
- The bundled Classic takes and the host-driven flow: whether timers should come next or wait
  for M2 content packs.
- The host screen is a separate surface and does not join the player list; the host joins on a
  phone like everyone else if they want to play.
