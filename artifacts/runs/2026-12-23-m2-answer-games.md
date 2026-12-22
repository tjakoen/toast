# M2 answer games: Category Clash and Name That Stack Trace, 2026-12-23

## Built

- **Category Clash** is playable in the Town Hall from MIL Markdown boards. Four or more players
  type free-text answers; the fastest correct answer takes the full clue value, other correct
  answers half, and the final clue supports whole-number wagers capped at the larger of 500 or
  the player's score, with wrong wagers losing at most the current score. The host toggles wagers,
  picks 3 to 12 clues (default 6) and picks Team classics or Spicy. The host board shows the
  category grid, current cell, answer count and answer-by-answer reveal; phones show the clue,
  answer field and final wager field.
- **Name That Stack Trace** is playable in the Library from MIL Markdown error-snippet decks.
  Each item has a prompt, an indented error snippet, four options and one correct answer. A
  correct answer pays 100 points. The host picks 3 to 14 traces (default 8) and Team classics or
  Tricky traces. The host shows the wrapped snippet, reveal counts and the correct answer; phones
  pick A to D and can change until reveal. The Library keeps its Trivia voting ring, and the host
  starts Stack Trace from the host controls.
- **Content and engine:** `tools/packs.ts` parses and validates both new pack shapes and preserves
  stack snippet indentation. New packs: `category-clash-team-classics.md`,
  `category-clash-spicy.md`, `stack-trace-team-classics.md`, `stack-trace-spicy.md`; `bun run
  packs:build` regenerated `src/packs.generated.ts`. New wrappers: `src/category-clash.ts` and
  `src/stack-trace.ts`. New pure modules and views are registered in the module and view
  registries; `GameOptions`/`ConfigureOptions` carry the `wagers` toggle and the lobby chalk setup
  renders toggle controls. `public/rooms/townhall/` reuses the library interior assets with its
  own manifest, title and station labels. `docs/games.md`, `docs/content-packs.md`,
  `docs/room-kit.md`, `docs/HANDOFF.md`, README, PLAN and M2 plan are synced.
- **Decision and traceability:** `design/decisions/0030-m2-answer-games-category-clash-and-stack-trace.md`
  records the rules, pack formats and tradeoffs. `design/requirements.yaml` adds
  `category-clash-scoring` and `stack-trace-scoring`. The town seat list is keyboard-focusable to
  fix a scrollable-region axe finding seen with four players.
- **Coverage:** `src/answer-games.test.ts` covers packs, answer normalization, fastest-correct
  scoring, final wagers, auto-advance, errors and lobby setup. `src/architecture.test.ts` covers
  pack choices, generic dispatch, autoplay and late audience joins for both games. New
  `tools/e2e-answer-games.ts` (`bun run e2e:answer-games`) plays three Category Clash clues with a
  final wager and three stack traces with four phones. `tools/screens.ts` now captures 67 screens
  including both new games, and `tools/a11y.ts` audits 28 states including both new games.

## Verification

```
$ bun run check
$ tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.test.json && tsc --noEmit -p tsconfig.integration.json
(exit 0)

$ bun run test
371 pass
0 fail
2500252 expect() calls
Ran 371 tests across 11 files.

$ bun run test:integration
15 pass
0 fail
34 expect() calls
Ran 15 tests across 1 file.

$ bun run packs:check
$ bun run tools/packs.ts --check
packs ok

$ bun run plans
$ proof check
15 plans, 0 problems
OK

$ bun run screens
67 screens, 0 findings

$ bun run a11y
Accessibility audit passed.
(28 audited states, all ok)

$ bun run e2e:answer-games
ok host and 4 phones joined room BBRP
ok Category Clash plays in the Town Hall room
ok final-clue wagers are on by default
ok the host board paints four category columns
ok clue 1 shows every submitted answer
ok clue 2 shows every submitted answer
ok clue 3 shows every submitted answer
ok Category Clash scores every player
ok Category Clash finishes back in town
ok the host board prints the error snippet
ok Name That Stack Trace finishes back in town
ok no page errors
E2E answer games passed: room BBRP

$ bun run e2e:game / e2e:town / e2e:trivia / e2e:estimate
E2E game passed: room TFPM
E2E town passed: room VGZP
E2E Trivia passed: room SMBS
E2E Estimate It passed: room CHBV
```

## Evidence

- Full gate outputs: `artifacts/runs/2026-12-23-m2-games/screens.txt`,
  `a11y.txt`, `e2e-answer-games.txt`, `e2e-game.txt`, `e2e-town.txt`, `e2e-trivia.txt`,
  `e2e-estimate.txt`.
- 67 screenshots: `artifacts/runs/2026-12-23-m2-games/screens/` (new game shots start at 39).
- Browser e2e shots: `artifacts/runs/2026-12-23-m2-games/clash-host-prompt.png`,
  `clash-phone-wager.png`, `stack-host-prompt.png`, `stack-phone-answer.png`.

## Not done

- The Town Hall reuses the library interior art until a dedicated painted room pack lands.
- Category Clash ships as an individual answer game, not the planned team format; the catalog
  entry now describes the shipped format.
- Stack Trace has no separate town voting ring; it shares the Library with Trivia.
