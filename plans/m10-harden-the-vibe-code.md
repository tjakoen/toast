---
id: m10-harden-the-vibe-code
status: todo
track: quality
depends: [m9-town-interiors]
touches:
  - src/room-state.ts
  - src/modules/
  - src/views/
  - public/town/
  - public/styles/
  - tools/town/gen.py
  - PLAN.md
  - docs/HANDOFF.md
owner: ai
---

# Harden the vibe code

TOAST was built fast, in one long chat and then in Claude Code. The gates are green (371 tests, three
type checks) but green gates only prove the code does what the tests say. This plan fixes the places
where the code and the written rules disagree, before more games are stacked on top.

## What the audit found

| Finding | Evidence | Why it matters |
|---|---|---|
| The dependency direction in CLAUDE.md was not enforced | 15 type-only import cycles ran between room-state.ts, helpers.ts, rooms.ts, the modules and the views; there were no runtime (value) cycles | Fixed on 2026-12-29 with src/state-types.ts and src/imports.test.ts. The first audit overstated this as value cycles |
| Per-game wrappers duplicate the module registry | room-state.ts exports start, configure, advance and answer functions for each of five games (lines 660 to 830) next to the generic startGame, configureGame and advanceGame | Game six means editing the 869-line rules file again, which is what the module design was meant to prevent |
| Tokens only is not true | about 1,000 hard-coded hex colours in each generated town page, 44 in modal.css, 33 in room.css, 33 in arena.js, 33 in town.js; toast.css holds 81 token definitions but 87 hex values | The re-skin promise (override tokens) fails for the town, which is the whole product |
| The town client is a monolith | public/town/town.js is 1,116 lines with 75 DOM queries and 49 listeners; arena.js adds 531 | CLAUDE.md says script is allowed for the town, but one file cannot be tested or reviewed |
| The tests prove rules, not the product | 371 passing tests, but no live session with real people yet; deploy is still owner gated | HANDOFF and PLAN.md both say realtime bugs only show up with 15 people |
| The docs were hard to scan | HANDOFF Known gaps was one run-on list and AGENTS.md was not a symlink to CLAUDE.md | A fresh session reads that first. The chat-* plans and the M1 and M7 statuses were checked and are correct: they are done records and unplayed live gates |
| The repo is heavy | the git history is about 1 GiB even after git gc (packed 2026-12-29, 1,015 MiB), so the weight is in the art, not in loose objects, assets is 78 MB, art sheets are up to 3.7 MB PNGs | Clone time, and a public release cannot carry this as is, and shrinking it means rewriting history or moving art out of git |
| Open release blockers | ADR 0004 (art terms) and ADR 0003 are still proposed; MIT or AGPL is undecided | M8 cannot start with these open |

## Steps, in order

1. **Make the architecture rule true and enforced (done 2026-12-29).** Move shared types and the small helpers (ownValue,
   playerOf, PLAYABLE) out of room-state.ts into a leaf file that imports nothing from the game code.
   Add an architecture test that builds the import graph from src and fails on any cycle or any
   upward import. Done when that test passes and CLAUDE.md states the real direction.
2. **Collapse the per-game wrappers (done 2026-12-29, and checked by adding a throwaway sixth game).** Route start, configure, advance and answer through the module
   registry only, delete the ten-plus per-game exports from room-state.ts, and update the callers and
   tests. Done when adding a game touches src/modules, src/views, src/games.ts and a pack, and nothing else.
3. **Enforce tokens (done 2026-12-29: 275 literals remain, all painted art with a written reason in src/tokens.test.ts, each file capped).** Classify each hex colour as a token definition, a legitimate asset colour or a
   leak. Replace leaks with tokens, make tools/town/gen.py emit tokens instead of literals, and add a
   test that fails on a new literal outside the token files. Done when the count outside token files is
   zero or each remaining one has a written reason.
4. **Split the town client (done 2026-12-29: town.js and arena.js; every town script is under 400 lines).** Cut town.js into modules by job (camera, people, input, scene data,
   settings) with the same behaviour, and pull the pure maths into files the unit tests can import.
   Done when no client file is over about 400 lines and e2e:town still passes.
5. **Run it with people.** Deploy, play one live session with the team, and record what broke in
   artifacts/runs/. Fix only what that session shows. This step is Tjakoen's call because deploy is owner gated.
6. **Clean the docs and the repo.** Done on 2026-12-29: HANDOFF Known gaps is a table and AGENTS.md is
   a symlink to CLAUDE.md. The PNG sheets stay in git history (owner's call, 2026-12-29), so the 1 GiB stays.
7. **Close the release decisions.** MIT chosen on 2026-12-29 (design/decisions/0032). The owner confirmed the art is his own and fine
   to ship, so ADR 0004 is accepted.

## Order and risk

Steps 1 and 2 go first because every later step touches the rules file. Steps 3 and 4 are independent
of each other. Step 5 can run any time after step 2 and should not wait for step 4. Step 6 is cheap and
can go first if wanted. Each step ends with check, test and the relevant e2e green, and with a report
in artifacts/runs/.

## Not in scope

New games, new art and the unplaced buildings. They wait until steps 1 and 2 are done.

## Step 2 follow-up

The 35 per-game exports are out of room-state.ts (869 lines down to 449 across steps 1 and 2) and live
in src/test-games.ts, which only tests import.

On 2026-12-29 a throwaway sixth game was added by copying Name That Stack Trace as Who Said It, to
see what a new game touches. It compiled, played through the generic engine, and passed every test
once these were done: a new module and view (2 new files), their two registry lines, a catalog
status in src/games.ts, the game's name in its room's room.json, and its state types in
src/state-types.ts. room-state.ts, room.ts, fragments.ts and worker.ts needed no change. The
exercise also found and fixed three traps: PLAYABLE took its order from where a module was registered
(it now follows the catalog), ROOM_FOR_GAME repeated what each room.json already says (it is now
read from the manifests), and three tests hard-coded the list of playable games (they now read the
catalog). The stub was then removed. docs/games.md is regenerated with bun run games:doc.
