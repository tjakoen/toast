# Game modules

A playable game is a module in `src/modules/` plus a view in `src/views/`. The shared engine in `src/room-state.ts` owns the town, seats, host election, phase timers, auto-advance, auto-reveal, session podium and the lifecycle around a game. A game module owns its state shape, rules, scoring and player actions. Adding a fourth game should not add a branch to `room-state.ts`, `room.ts` or `fragments.ts`.

## What a module implements

Every module exports an object satisfying `GameModule<G>` from `src/game-module.ts`:

| Hook | Purpose |
| --- | --- |
| `id`, `minPlayers`, `roundRange`, `defaultRounds`, `packs` | metadata; `minPlayers` must match the catalog entry |
| `get(state)` / `set(state, game)` | read and write its slice of `state.gameStates`, keyed by game id |
| `start(state, actor, options)` | host starts from town; checks host, town phase and stale game count |
| `launch(state, options)` | the town vote launches the game without a host actor |
| `configure(state, actor, options)` | host changes lobby settings: mode, rounds, pack |
| `advance(state, actor, expect, now)` | host moves the phase on; checks stale phase/round/serial |
| `step(state, now)` | pure transition used by timers, auto-reveal and host advance |
| `act?(state, playerId, action, now)` | phone actions, dispatched by `action.action` |
| `allAnswered?(state)` | whether every eligible online player has answered |

Room state stores the active game's private state in `gameStates[id]`. The bakery-era fields `hotTakes`, `trivia` and `estimate` remain as mirrors for stored rooms and older callers; hydration fills `gameStates` from them.

## How the engine reaches a module

`src/modules/index.ts` holds the `MODULES` registry. `PLAYABLE` is its key order. `startGame`, `configureGame`, `advanceGame`, `actGame`, `autoReveal` and `autoAdvance` all look the module up by `state.game`; `finishTown` builds the vote winner from `PLAYABLE` and calls its `launch`. `src/room.ts` parses one generic envelope (`start_game`, `configure_game`, `advance`, `act`, `set_watching`, podium messages) and never checks a game id.

The socket protocol uses generic messages:

- host: `{ t: 'start_game', id, game: gameCount, mode?, rounds?, pack? }` and `{ t: 'configure_game', id, mode?, rounds?, pack? }`
- phase: `{ t: 'advance', phase, round, game }`
- phone: `{ t: 'act', action, round?, game?, choice?, value?, text? }`
- audience: `{ t: 'set_watching', on }`
- session: `{ t: 'podium_open' }`, `{ t: 'podium_close' }`, `{ t: 'reset_session' }`

Older message names still parse into the same envelope as a compatibility shim.

## What a view implements

`src/views/index.ts` maps game ids to a `GameView` with `host(state, open)` and `player(state, me, open)`. Each view returns the inner HTML of the stage panel starting with the opening `<div id="stage">`. Shared pieces (scoreboard, roster, lobby setup from the catalog, advance form, podium, spectator panel) live in `src/views/shared.ts`. A player with `me.watching` gets the shared spectator panel and can join in with a button.

## Adding a game

1. Add a data module in `src/` (or packs in `content/packs/` when the game is content-driven).
2. Add the rule module in `src/modules/<id>.ts` and register it in `src/modules/index.ts`.
3. Add the host and phone view in `src/views/<id>.ts` and register it in `src/views/index.ts`.
4. Add the catalog entry in `src/games.ts`, including its host controls, and run `bun run games:doc`.
5. Add the room manifest in `public/rooms/<room>/room.json` and a game-to-room entry in `src/rooms.ts`; the server and the client both read that manifest for stations, platforms and item spots.
6. Add tests, browser e2e coverage and a run report.

The architecture test in `src/architecture.test.ts` checks that every playable catalog entry has a module, a view, a room and matching metadata.
