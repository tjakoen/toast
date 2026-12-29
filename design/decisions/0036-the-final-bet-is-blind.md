---
id: 0036
status: accepted
---
# The final Category Clash bet is blind

## Context
The final wager was typed beside the clue, so a player bet after knowing whether they could answer.
A wrong answer lost at most the current score, so a player on 0 risked nothing for up to 500.

## Decision
On the final clue players see only the category and bet first. A bet is a whole number from 100 to
the player's score, or 100 for a player below that. The clue shows when the host moves on or the
clock runs out. A right answer adds the bet. A wrong answer, or a bet with no answer, loses all of
it, and a score can go below 0. A player who answers without having bet has 100 at stake; a player
who neither bets nor answers loses nothing.

## Consequences
The final round has one more step. Scores can be negative, which the invariant tests now allow.
