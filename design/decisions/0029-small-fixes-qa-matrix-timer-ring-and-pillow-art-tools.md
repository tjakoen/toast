---
id: 0029
status: accepted
---
# Small fixes: QA matrix, timer ring and Pillow art tools

## Context
The follow-up audit left a set of small, high-value items: docs and plan statuses lagged the
shipped games, the screenshot and accessibility tours covered only one theme/appearance, the
phase timer was plain text, the art checker and town-prop cutter needed NumPy/SciPy on a Mac
that only has Pillow, and the host-vote/promo modals had a button-specificity bug discovered
while checking the handover states.

## Decision
- Sync PLAN.md, plans m2/m9, README and docs/HANDOFF.md to the current three playable games,
  painted rooms and remaining work; mark docs/design-audit.md's Fix first list as done with the
  remaining bigger bets named.
- Add a timer ring: `stage` carries `data-phase-total` from `PHASE_SECONDS`, `clock.js` sets
  `--turn-pct` from the server deadline, and the `#turn-clock` masked conic-gradient ring drains
  with the countdown. `e2e:trivia` asserts the ring decreases with the seconds.
- Extend the QA matrix: `screens.ts` now checks the tooth-builder “Looks good” save/navigation,
  captures dark and light landing, dark host lobby and phone vote, the phone toast editor and a
  landscape phone town; `a11y.ts` audits dark landing/game/phone screens and reduced motion.
- Add `e2e:handover` for the host-vote and new-host-promo modals, and restore modal button/row
  palette specificity inside `.oven` pages so vote rows and primary/secondary buttons use the
  shared modal colours.
- Rewrite `tools/art/asset-check.py` and `tools/art/cut-town-props.py` with Pillow only;
  `bun run art:check` now works without NumPy or SciPy.

## Consequences
The standard screen tour captures 50 screens and four seasonal full runs capture 50 screens each
with 0 findings; axe passes 14 audited states including dark and reduced motion; the handover
dialogs fit and read correctly on a phone; the timer communicates time left at a glance; and the
art tooling has no Python package gap beyond Pillow.
