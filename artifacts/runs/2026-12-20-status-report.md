# Status report: tests, screens and findings

Run on 2026-12-20 against commit a9b0bef plus the changes in this run. Gate output is pasted as it printed.

## Gates

| Layer | Command | Result |
|---|---|---|
| Type check, three configs | bun run check | clean |
| Unit and in-process integration | bun run test | 207 pass, 0 fail, 7 files |
| Live integration (real wrangler, real sockets) | bun run test:integration | 8 pass, 0 fail, 3.7 s, starts its own server |
| Behavioral, counter | bun run e2e:counter | E2E counter passed: 20 phones |
| Behavioral, game | bun run e2e:game | E2E game passed: 26 checks, no page errors |
| Behavioral, town | bun run e2e:town | E2E town passed, including the arena |
| Screen tour | bun run screens | 25 screens, 0 findings (no sideways scroll, no console errors) |
| Playtest, gating | bun run playtest | passed in 43 s: rooms of 8, 30 and 60 players at the same time |
| Playtest, stress | bun run playtest:crowd | fails by design: see finding 1 |

## What was added

- src/invariants.test.ts: 300 seeded random rooms of 160 actions against the pure rules, with a coverage test so it cannot pass by staying in the lobby.
- src/room.test.ts: the Worker and the Durable Object run in process against a fake Cloudflare runtime (26 tests).
- tests/integration/live.test.ts: the same contract over real sockets.
- src/assets.test.ts: no page, scene or manifest points at a missing file.
- src/games.ts and src/games.test.ts: the game catalog (player ranges, team rules past a table, host controls, scene) and a test that every head count from 1 to 200 gives a valid lineup. docs/games.md is generated from it.
- tools/playtest.ts: scripted players (walkers, brawlers, droppers, idle probes, one spammer per room) in several rooms at once.
- tools/screens.ts: the screen tour behind the pictures below.
- tools/e2e-game.ts brought up to date with the town flow, which it had drifted from.
- docs/testing.md explains the layers.

## Screens

Host, at laptop size and in each season, and the game screens: [sheet-host.png](2026-12-19-status/sheet-host.png).

![Host screens](2026-12-19-status/sheet-host.png)

Phone, from joining through a round and the arena: [sheet-phone.png](2026-12-19-status/sheet-phone.png).

![Phone screens](2026-12-19-status/sheet-phone.png)

## Playtest numbers

Three rooms at once on one local server. Per phone, averaged over the run.

| Room | Calm KB/s | In a game KB/s | Biggest update | Round trip p50 / p95 | Screens follow the host p95 | Players lost |
|---|---|---|---|---|---|---|
| 8 | 8.8 | 18.8 | 3 KB | 109 / 147 ms | 32 ms | 0 |
| 30 | 30.5 | 99.2 | 7.5 KB | 96 / 141 ms | 34 ms | 0 |
| 60 | 54.6 | 298.4 | 13.9 KB | 106 / 137 ms | 47 ms | 0 |

Stress, one room of 150 players: 100 KB/s calm and 174 KB/s in a game per phone, a 33 KB biggest update, screens following the host in 2.3 s at p95 (alone) and 5 s or worse beside other rooms, and a player who dropped could not reconnect within 8 s.

## Findings

Ranked by what hurts most.

1. Traffic grows with the square of the crowd. Every soft update sends every player to every phone about eleven times a second, so one phone at 60 players pulls about 300 KB/s in a game, which is roughly 18 MB a minute on mobile data. At 150 players the room could not accept a reconnecting socket in 8 seconds even alone. The counterfactual matters here: alone, 150 players do converge (p95 2.3 s), so the ceiling is the room's own send volume, and beside other rooms on one local server it starves them, which may be a local-server limit that Cloudflare does not share. That part is unproven. Fix: send only changes, send only the toasts near yours, draw a crowd past a count as a few toasts and a number, and slow the arena rate. This is already a step in plans/m9-town-interiors.md.
2. Fixed in this run: the host could not change the room theme from the town. The Apply button is hidden there and nothing submitted on change. The select now submits itself, with a test.
3. The Appearance control is hidden in the town on host and phone, so nobody can choose dark mode there and the town follows the system setting only. It should move onto an object in the world.
4. At laptop size the host tray covers the right side of the town, including the Bandstand and Toastie Hall circles (screen 05). Tablet portrait puts it below the town and looks right.
5. Games are still a flat card over a tan gradient with the arena as a strip underneath (screens 12 to 22). That is the thing the owner does not want. Decision 0010 and the M9 plan describe the move to rooms inside the town.
6. On the phone during a game, a pale empty rectangle sits above the arena strip, and the take card clips behind it until the page is scrolled (screens 13, 15, 18, 20).
7. Fixed in this run: town.js threw a page error when a websocket open event arrived without detail. It now checks first.
8. A rejected message answers the sender with an error update every time, with no limit. A noisy client at 150 players produced about 3,500 of them in a run. Rate-limit or collapse them.
9. Only Hot Takes can be played. Fifteen games are catalog entries without rules.
10. Items in the arena are still emoji, not painted sprites.
11. The old game e2e had drifted from the town flow and had been red since the town landed. It is green again and now guards against that.
12. After heavy runs the local wrangler server wedged (workerd near 1 GB, no answers). This is the dev server only and is not shown to happen on Cloudflare.

## Not done and not verified

- No real phone, no mobile network and no production Cloudflare deployment were tested.
- No keyboard-only or screen reader pass, and no contrast audit.
- Content was not read for tone.
- An independent auditor review has not been run.
- Nothing is pushed.
