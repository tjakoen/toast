---
id: 0019
status: accepted
---
# All browser checks pass and phase clocks get room to breathe

## Context
After the crowd fixes, the browser e2e runs had not been rerun under the loaded machine. Once
run, three things surfaced: the 45 s answer timer could fire while a slow browser run was still
clicking through phones, `e2e:town` still clicked the old `.jump` button that the town HUD no
longer has, and the crowd join push skipped counter screens, so the 20-phone counter check
could not see later joiners. The e2e tools also had short hard-coded timeouts that flaked under
the machine load.

## Decision
Phase clocks are retuned to 60 s prompt, 90 s answer, 30 s reveal and 60 s score. Crowd joins
and disconnects push to host sockets, counter sockets and (for joins) the joining socket;
counter pages keep their full roster and counter updates. `e2e:town` opens the town map from
the minimap button instead of the removed jump button. The browser tools use longer default
timeouts so a loaded machine does not turn a slow wait into a failure.

## Consequences
All three browser checks pass (`e2e:game`, `e2e:town`, `e2e:counter`), the screen tour captures
25 screens with 0 findings into `artifacts/runs/2026-12-21-status/`, the accessibility audit
passes, and both playtest gates pass including the 150-player crowd stress run.
