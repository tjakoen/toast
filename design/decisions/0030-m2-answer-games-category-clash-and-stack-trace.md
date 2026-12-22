---
id: 0030
status: accepted
---
# M2 answer games: Category Clash and Name That Stack Trace

## Context
Hot Takes, Trivia and Estimate It were playable while the last two M2 answer games stayed
catalogued as planned. The MILL Markdown pack format already drove the first three games, the
generic module/view dispatch existed, and the town already had a Town Hall ring for Category
Clash. Name That Stack Trace had no ring, but the Library manifest and art plan already reserved
its back room for it.

## Decision
- **Category Clash** plays in the Town Hall from Markdown category boards (`category-clash` packs
  in `content/packs/`). A board has categories with valued clues; just like a quiz board, clues
  play from the lowest value row first, left to right. At least four players join. Everyone types
  a free-text answer during the answer phase. The fastest correct answer takes the full clue
  value, other correct answers take half, and wrong answers score nothing. When final-clue
  wagers are on, the last clue lets each phone wager a whole number from 0 up to the larger of
  500 or their current score; a correct wager adds the wager and a wrong one loses at most the
  player's current score. The host sets 3 to 12 clues (default 6), toggles wagers, and picks Team
  classics or Spicy. The host sees the painted category board, the current cell, live answer count
  and every answer on reveal; phones get the clue, answer field and final wager field. Answers are
  compared after lowercasing, removing punctuation and leading articles, and collapsing spacing,
  against the primary answer and its aliases.
- **Name That Stack Trace** plays in the Library from Markdown four-option decks (`stack-trace`
  packs in `content/packs/`). The template follows Trivia: each item carries one prompt, an
  indented error snippet, four options and one `[x]` answer. Answers are worth +100 points. The
  host sets 3 to 14 traces (default 8) and picks Team classics or Tricky traces. The host shows
  the full error snippet and reveal counts; phones pick A to D and can change their choice until
  reveal. The Library keeps its single Trivia voting ring; the host starts Stack Trace from the
  host controls next to Trivia.
- **Content format:** `tools/packs.ts` accepts `category-clash` and `stack-trace` alongside the
  existing games, validates category counts, clue answers and stack-trace snippets, and preserves
  newlines and indentation in stack snippets in the generated module. `src/category-clash.ts` and
  `src/stack-trace.ts` are typed wrappers over the generated data.
- **Engine integration:** both games are `src/modules/*` modules registered in the module and view
  registries, with `start`, `configure`, `advance` and `act` wrappers exported from
  `src/room-state.ts`. `GameOptions`/`ConfigureOptions` gain an optional `wagers` toggle and the
  lobby chalk setup renders toggle controls. The Town Hall room reuses the library interior
  assets for now, with its own manifest, title and station labels.
- **Accessibility fix found by the new QA coverage:** the town seat list can scroll horizontally
  with four or more players, so it is now keyboard-focusable.

## Consequences
Five games are playable end to end and all five pass browser e2e locally. The standard screen tour
now captures 67 screens including Category Clash and Stack Trace, and the axe audit covers their
lobby, question, answer and reveal states (28 audited states) with no violations. A fourth Markdown
pack game needs only content and a typed wrapper. Category Clash currently has no team mode; the
catalog entry describes the shipped individual format. A dedicated painted Town Hall interior
remains art work for M9.
