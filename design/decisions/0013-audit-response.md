---
id: 0013
status: accepted
---
# The audit response: local assets, durable elections and a lighter crowd path

## Context
The full audit on 2026-12-21 (`artifacts/runs/2026-12-21-full-audit.md`) found that the pages
depended on a CDN for GRAIN, htmx and fonts, that the CDN font URLs 404 so Redaction never
loaded, that shared modals had contrast and focus defects, that the host election lived in a
volatile `setTimeout` and did not notice a majority created by a disconnect, and that a
150-player room stalled during joins because every save pushed every screen in series. It also
found smaller gameplay gaps: seasonal decks shorter than the maximum round count, no final
winner callout, offline seats that could never be freed, and start buttons that offered a game
before enough players were present.

## Decision
1. **Ship the visual and script dependencies ourselves.** `public/fonts/` carries the four
   Redaction woff2 files, `public/vendor/` carries htmx 2.0.4, htmx-ext-ws 2.0.2 and the GRAIN
   stylesheets. Pages load only local files. `toast.css` also declares the local `@font-face`
   rules, so the font loads even if the vendored variables stylesheet changes.
2. **Fix the shared contrast and focus defects.** Primary modal buttons use dark wood ink on
   matcha instead of white. Error chips use a dark red on paper. Dialogs move focus in, trap Tab,
   restore focus on close and dismiss on Escape where allowed. The picker is a roving radio
   group with arrow keys. The arena touch pad shows for coarse or any-coarse pointers. Reduced
   motion also disables the arena particles, shake, flash, town banner burst and decorative
   animations.
3. **Make the host election durable.** `RoomState.electionDueAt` records the end of the grace
   window; `RoomDO` stores it through the Durable Object alarm alongside the town vote. A host
   handover starts a fresh grace window, keeps the host-away banner honest, and a disconnect
   that leaves a candidate with a majority completes the handover without waiting for another
   vote. `push` only sends a host-vote frame while an election exists, and clears it once.
4. **Cheapen the crowd path.** Up to 16 sockets a save still pushes immediately. Above that,
   joins and phase changes coalesce into one full push 30 ms later, sends run concurrently, and
   soft updates tick at 160 ms past 60 sockets. A repeated identical error on one socket is
   collapsed for two seconds while a different error is still shown.
5. **Close the gameplay gaps.** Both seasonal decks have twelve takes matching the round cap.
   The final score screen names the winner or the tie and returns with Back to town. The host
   can remove a disconnected seat in town or the lobby. Start buttons are disabled with a
   short explanation until three players are in town, and the answer counter counts online
   eligible players.
6. **Add a CI workflow.** GitHub Actions runs install, type check, unit tests and the live
   integration suite on every push and pull request.

## Consequences
The site is self-contained for its runtime assets and no longer breaks silently when the CDN
misses a path. A hibernated room still opens its host vote on time. Large rooms pay less
render and send work per join, though a single Durable Object still has a crowd ceiling.

## Not decided here
A second playable game, round timers, a full axe accessibility pass and removing the remaining
unused source art stay open; the town vote still only has Hot Takes to pick from.
