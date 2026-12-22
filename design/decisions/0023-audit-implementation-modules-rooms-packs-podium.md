---
id: 0023
status: accepted
---
# Audit implementation: modules, rooms, packs, audience and podium

## Context
The gameplay and graphics audit found rule/marketing mismatches, one missing payoff after
multiple games, no spectator role, five room-kit gaps, and a monolith where every new game
added branches to the engine, socket and fragments. It also found only one painted room
while Trivia and Estimate It advertised the Library and Windmill.

## Decision
- **Game modules.** Each playable game lives in `src/modules/<id>.ts` behind the `GameModule`
  contract in `src/game-module.ts`, registered in `src/modules/index.ts`. `room-state.ts`
  owns the shared engine and reaches games through the registry; `room.ts` parses one generic
  protocol (`start_game`, `configure_game`, `advance`, `act`, `set_watching`, podium messages)
  with a legacy alias shim. Per-game HTML lives in `src/views/<id>.ts`, registered in
  `src/views/index.ts`; shared HTML lives in `src/views/shared.ts`.
- **Rooms in server state.** `src/rooms.ts` reads every manifest in `public/rooms/`; a game
  starts with its `roomId` (Hot Takes bakery, Trivia library, Estimate It windmill). The
  arena server reads stations, platforms and item spots from the active room manifest, and
  the client swaps rooms from the state fragment. The host/phone banner reads the room title
  and icon from state instead of hard-coded "The Oven". Two new rooms, library and windmill,
  ship with backdrops, props and season variants.
- **Rule alignment.** Hot Takes Classic and Split Decision both require three online players,
  matching the catalog. Split Decision's prompt has a phase timer, and the host (or the timer)
  can skip an absent author to the next online writer. Estimate It rejects guesses outside
  ±1,000,000,000. Late joiners after the lobby start as audience (`watching`) and can join in.
- **Audience and session podium.** A phone can watch the current game without counting toward
  eligibility or auto-reveal. Finished games are logged in `sessionGames`; the host can open a
  session podium with the top three and game winners, and start a fresh session that resets
  scores and clears the log.
- **MILL content packs.** `content/packs/*.md` are the pack source. `bun run packs:build`
  generates `src/packs.generated.ts`; `bun run packs:check` fails on drift. Hot Takes, Trivia
  and Estimate It each ship Team classics and Spicy decks, selectable in the lobby. The format
  is documented in `docs/content-packs.md`.
- **Graphics and tooling.** Arena name tags fade when toasts cluster (`tight`/`crowded`
  classes). Vote-ring labels carry per-ring `labelDx`/`labelDy` offsets in `src/town-map.json`.
  `tools/art/room-pack.py` falls back to pure Pillow when NumPy/SciPy are absent. The bakery,
  library and windmill day, Halloween and Christmas backdrops are one painted family with the
  same blank centre wall and clear floor band; their foreground props are reduced to
  interactive stations and the reading desk.

## Consequences
A fourth playable game needs a rule module, a view, catalog metadata, a room manifest and
content packs, not edits to the engine or socket handler. All three playable games have their
own room and stage set. Content contributors add Markdown and run one command. The three rooms
share one painted backdrop family across all three seasonal themes.
