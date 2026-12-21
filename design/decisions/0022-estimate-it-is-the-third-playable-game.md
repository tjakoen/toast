---
id: 0022
status: accepted
---
# Estimate It is the third playable game

## Context
Hot Takes and Trivia are playable, and the Windmill already has a ring in the town map with a
finished building sprite. The catalogue listed Estimate It as planned with controls that did
not match a shipped game. The next answer game in M2 is a numeric estimate game that everyone
can play at once.

## Decision
Estimate It is playable from the Windmill. It uses the same phase machine as Trivia and Hot
Takes: lobby, prompt, answer, reveal, score and back to town. Phones enter a number; they can
change it until reveal. Closest guess earns 100 points, then 70, 40 and 10 for the rest, with
ties sharing a rank. The host sets 3 to 12 questions in the lobby, default 6, from a bundled
12-question deck in `src/estimate.ts`. No single game repeats a question. The game is an
individual game at every head count.

The town vote now counts The Oven, The Library and the Windmill. `tools/e2e-estimate.ts` and
`bun run e2e:estimate` play three questions in a browser; the screen tour also captures the
Estimate It lobby, question, phone guess, reveal and score screens. The catalogue entry for
Estimate It is now playable with its real host controls.

## Consequences
Three games are playable in a room with scores carried on the same player rows. A fourth
catalogue entry is marked unplaced (Two Truths) until it has a building and ring, so every
placed game has exactly one circle and every circle one game.
