# CLAUDE.md: TOAST

> Read this first, then the docs it points to. Keep it accurate: if you change how the project
> works (a command, a rule, a folder), update this file in the same change. This repo wires into
> Tjakoen's personal standards at https://portfolio.tjakoen.com/standards. Reference them, don't
> fork them.

## What this is

TOAST is a free, open source party game platform for remote teams, deployed on Cloudflare. The
host shares a screen, players use phones, there is no player cap. Between games everyone walks
around Toast Town and votes by standing in a building's circle.

Dependency direction runs one way: state-types.ts (ids, constants and state shapes; it reads town-map.json and takes
the three module state types from trivia.ts, estimate.ts and stack-trace.ts, and nothing else) is
imported by helpers.ts, the game modules and the views; deck.ts (seeded content order, imports nothing) serves the modules and room-state.ts; room-state.ts (pure rules) is imported by
fragments.ts (HTML) and room.ts (the Durable Object); worker.ts routes, mints room codes and host keys, draws the join QR and rate limits room creation, and holds no game rules. Nothing imports
upward, and src/imports.test.ts fails on any import cycle. The look is
GRAIN with the toast flavor (public/styles/toast.css); the stack is BREAD.

## Reading order

1. [PHILOSOPHY.md](https://github.com/tjakoen/tjakoen.github.io/blob/main/docs/PHILOSOPHY.md), the why beneath the stack.
2. [AI-DEVELOPMENT.md](https://portfolio.tjakoen.com/standards/ai-development) and [SESSION-LOOP.md](https://portfolio.tjakoen.com/standards/session-loop), the rulebook.
3. [docs/HANDOFF.md](docs/HANDOFF.md), what the planning chat decided and left open.
4. [PLAN.md](PLAN.md), then the plans folder: what's next and what's in flight.
5. [docs/overview.md](docs/overview.md), the full product plan: games, engine, themes, town.
6. The design folder (architecture, flows, decisions, requirements), rendered by PANTRY.

## Commands

```sh
bun install
bun run dev        # wrangler dev
bun run check      # tsc for the Worker and for the tests (both must stay green)
bun run test       # unit tests and the in-process integration tests (src/)
bun run test:integration # real wrangler, real sockets, no browser
bun run playtest   # scripted players in rooms of 8, 30 and 60 at once; playtest:crowd stresses 150
bun run screens    # screenshot every screen into artifacts/runs/
bun run games:doc  # regenerate docs/games.md from src/games.ts
bun run packs:build # regenerate src/packs.generated.ts from content/packs/*.md
bun run packs:check # fail when a Markdown pack and the generated module differ
bun run e2e:counter # 20 browser pages bump the counter on wrangler dev (Playwright)
bun run e2e:game  # host plus 3 phones play Hot Takes classic and Split Decision
bun run e2e:trivia # host plus 2 phones play three Trivia questions and return to town
bun run e2e:estimate # host plus 2 phones play three Estimate It questions
bun run a11y       # axe-core audit of the main pages, town and Trivia screens
bun run pantry     # PANTRY cockpit on :4400 (plans, docs, design)
bun run plans      # proof check, lints the plans
bun run town       # regenerate public/town (prototype pages and the live town-scene) from tools/town
bun run art:seasonal # recut seasonal town sheets into public/art
bun run e2e:town  # host plus 2 phones play the whole town loop: walk, vote, game, back to town
bun run e2e:handover # the host screen closes and the phones elect a new host
bun run e2e:labels # no two vote labels overlap on the host town at three screen sizes
bun run e2e:answer-games # host plus phones play the answer-style games
bun run art:check -- new.png --kind building --ref assets/art/sheets/*.webp
```

## How I work here (non-negotiables)

- **I build with AI, out loud, on purpose.** No Co-Authored-By lines. The receipt is the README
  badge and footer.
- **Rules live in room-state.ts, pure and tested.** The Durable Object stores and broadcasts; it
  never decides.
- **The browser holds no game state.** The room pushes HTML fragments with hx-swap-oob. Script on
  the client only for the town (camera, people, input) and the arena under a game. Sketchy and Coding Race are planned and do not run yet. A phone walks its
  own toast ahead of the room and the room corrects it.
- **Tokens only.** Pages read GRAIN and toast.css tokens; re-skin by overriding tokens. Colour literals
  outside token files are counted per file by src/tokens.test.ts, whose ceilings may only go down;
  new colours get a token in public/styles/toast.css.
- **A room code is the only secret, and that is a choice.** Anyone with the code can join. The host seat is protected
  by the host key (kept in the host browser's localStorage, so do not host from a shared computer), by the rule that a
  seat which joined while no host was connected cannot vote in a host election, and by per-socket message, frame and
  socket caps in src/limits.ts.
- **Contracts fail loudly.** A bad request throws RoomError with words a player can read.
- **Definition of done** = code + tests + docs synced + check and test green + a decision record
  in design/decisions when a decision was made. All of them.

## Sync table

| When you change | Also change |
|---|---|
| A rule in room-state.ts | its test, and design/requirements.yaml if a requirement moves |
| A building or vote circle | src/town-map.json (circle and footprint), then bun run town |
| The art | run tools/art/asset-check.py, then bun run town; note new sprites in docs/art-prompts.md; a changed building also needs tools/art/snow-roof.py <name> |
| A season prop, color or monthly default | tools/town/season.py and/or tools/art/cut-seasonal.py, then bun run town; monthly defaults live in src/room-state.ts; preview with ?season=valentines, ?season=easter, ?season=halloween or ?season=christmas |
| A game's players, teams or host controls | src/games.ts, then bun run games:doc |
| A milestone's scope | its plan file in plans/ and PLAN.md |

## Voice

Follow [VOICE.md](https://portfolio.tjakoen.com/standards/voice): honest, concrete, opinionated
with the why; no backticks in prose; no em-dashes.

## README presentation

Follow [README-STANDARD.md](https://portfolio.tjakoen.com/standards/readme-standard): title
emoji, the badge row led by Made with, the footer. Keep it that way.

## Commit convention

Follow [COMMIT-STANDARD.md](https://portfolio.tjakoen.com/standards/commit-standard): gitmoji,
imperative title under 72 characters, one bullet per change. Every commit has Tjakoen Stolk as
author and committer, whichever harness ran the session. No Co-Authored-By lines, no session
links, no Generated with footers. In Claude Code, set "includeCoAuthoredBy": false.

## Evidence

A run closes with a report in artifacts/runs/, one file per run, YYYY-MM-DD-slug.md, with gate
output pasted verbatim and what was not done named. A visual change carries a screenshot of the
town at host and phone size.

## Hard-won lessons

1. **Billboards sort by depth, not by z-index.** In the CSS 3D town, z-index does nothing inside
   preserve-3d. Push a sprite toward the camera with translateZ (the ribbon uses --push) instead.
2. **Shadows belong to the ground, not the sprite.** Painted shadows under characters swing with
   the legs. Characters are generated with no shadow and the town draws a flat one.
3. **Spacing on sprite sheets decides whether cutting is automatic.** Ask for 80px around every
   item, or the cutter merges neighbours.
4. **Error messages carry player text too.** A RoomError can quote a name the player typed, so the
   room escapes it like any fragment. Found on the first live run, not by the unit tests.
