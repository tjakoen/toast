---
id: 0015
status: accepted
---
# Phase timers, auto-advance and the axe pass

## Context
The audit found the host had to click every phase, so a host who stepped away froze the game.
It also found no accessibility scan, a low-contrast avatar label and accessible-name mismatches
in the town HUD and phone modals.

## Decision
Game phases carry an optional deadline, `RoomState.phaseEndsAt`, driven by the same Durable
Object storage alarm as the town vote and the host election. When auto-advance is on (the
default), `autoAdvance` in room-state.ts steps the game on when the deadline passes: prompt
after 30 seconds, answer after 45, reveal after 20 and score after 20. Split Decision's prompt
has no timer because it waits for the author to write. Trivia uses the same clocks. The host
lobby has an Auto-advance switch (`set_auto`), and the host can still click any phase early.
The rules stay pure: `autoAdvance` takes the clock as an argument, `setAutoAdvance` stamps or
clears the deadline, and the Durable Object only stores the state and sets the alarm.

`bun run a11y` runs axe-core with Playwright over the landing page, avatar builder, host and
phone entry, town, and live Trivia lobby, question and answer screens. Fixes from the first
pass: the avatar label uses dark wood ink; the town HUD buttons no longer override their
visible text with a mismatched aria-label; the arena is a labelled region; host and play pages
carry an `sr-only` level-one heading; and the phone join modal settles before the contrast is
read. The audit tool is kept in `tools/a11y.ts` so the pass can be repeated.

## Consequences
A room keeps moving when the host closes the laptop; the host can choose manual-only pacing in
the lobby. The timers are generous enough for a spoken round and short enough that a dead host
does not stall a room.

## Not decided here
Auto-advance when every player has voted is not automatic; the host button or the clock still
ends the phase. Timers are not shown as a countdown on the screens yet.
