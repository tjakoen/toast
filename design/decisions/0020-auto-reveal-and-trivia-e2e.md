---
id: 0020
status: accepted
---
# Optional auto-reveal and a Trivia browser check

## Context
Phase clocks and the host button already move a game on, but the audit also suggested revealing
the moment every eligible player has voted. The 45-second answer clock and a host click were
still the only ways out of voting. Trivia also had socket and accessibility coverage but no
browser e2e of its own.

## Decision
Add an opt-in `autoReveal` room setting, off by default. When it is on, the last eligible
vote or Trivia answer moves the room to the reveal immediately, whether or not the host is
there. In Split Decision the author is not eligible, so everyone else voting is enough. The
host lobby shows a "Reveal when all voted" On/Off select for both Hot Takes and Trivia
(`set_auto_reveal`). Turning it on while an answer phase already has every vote reveals at
once. The host can still click early, and the phase clock still applies when auto-reveal is
off.

Add `tools/e2e-trivia.ts` and `bun run e2e:trivia`: a host and two phones play three Trivia
questions from the lobby through the countdown, answers, reveal, scores and back to town, with
no page errors.

## Consequences
Hosts who want the faster pace can turn auto-reveal on; hosts who want the dramatic reveal stay
in control with the default off. Trivia now has its own browser check alongside Hot Takes and
the town loop.
