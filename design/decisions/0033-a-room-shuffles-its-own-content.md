---
id: 0033
status: accepted
---
# A room shuffles its own content and remembers what it has shown

## Context
Two audits found the same thing: a second game in a room repeated the first one's questions, and the
right answer sat mostly on A and B. Content was picked by round and game number.

## Decision
A room gets a seed when it is made. src/deck.ts walks each deck in the order that seed gives, keeps
the ids already shown on the room state, and takes unseen ones first, then the longest unseen. Answer
options are shuffled from the same seed. Category Clash draws a four-category board from a larger
pack, so the board stays the size it was. It all stays pure, so a test can fix the seed.

## Consequences
The history lives with the room, so a new room starts fresh and can show what another room saw. A
new session in the same room keeps it. Clash ids are marked as shown when the game starts, so an
abandoned game uses them up. Tests can no longer expect a particular first question.
