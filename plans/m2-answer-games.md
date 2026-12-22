---
id: m2-answer-games
status: doing
track: games
depends: [m1-rooms]
touches: []
owner: ai
---

# Answer games

Trivia, Estimate It, Category Clash and Name That Stack Trace. The MILL content pack format lands here.

## Steps

- [x] Content pack format in Markdown (`docs/content-packs.md`, `bun run packs:build` / `packs:check`).
- [x] Trivia plays from a bundled 15-question deck with four-option answers and host round setup.
- [x] Estimate It plays from a bundled 12-question numeric deck with closest-guess scoring.
- [ ] Category Clash and Name That Stack Trace.

Trivia shipped as the second playable game in decision 0014; the MILL Markdown content pack
format landed with decision 0023 and powers Hot Takes, Trivia and Estimate It.

## Gate

Someone outside the core writes a pack from the docs alone.
