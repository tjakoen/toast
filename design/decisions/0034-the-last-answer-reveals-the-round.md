---
id: 0034
status: accepted
---
# The last answer reveals the round, and choice games get a shorter clock

## Context
Two audits found rounds waiting on the host or on a 90 second clock after everyone had answered.

## Decision
Reveal when all voted is on by default; the host can still switch it off. The answer clock is 30
seconds for Hot Takes and Trivia and 45 for Name That Stack Trace, which has to be read first.
Category Clash and Estimate It keep 90, because an answer there is typed.

## Consequences
A round in which everyone answered needs no click. A player cannot change a pick after the last
answer lands. A stored room that saved the old setting keeps it until the host changes it.
