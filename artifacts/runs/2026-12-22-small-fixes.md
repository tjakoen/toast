# Small fixes pass, 2026-12-22

## Fixed

- **Docs and plan statuses synced:** PLAN.md marks M2 and M9 as doing; M2 records the remaining
  Category Clash and Stack Trace, M9 records painted bakery/library/windmill interiors, arena
  waiting-room behavior, crowd limits and the remaining post-office/cellar and in-world
  Appearance items. README status now lists the three playable games, eleven toast bases, eight
  hats and five seasonal looks. docs/HANDOFF.md known gaps and tool notes are current, and
  docs/design-audit.md records the Fix first list as done with the bigger bets still open.
- **Timer ring:** the stage now carries `data-phase-total` from `PHASE_SECONDS`; public/town/clock.js
  sets `--turn-pct` from the server deadline and the `#turn-clock` masked conic-gradient ring
  drains as the countdown runs. `e2e:trivia` asserts that the ring decreases over time.
- **QA matrix:** `tools/screens.ts` now checks the toast builder's save-and-go flow, captures dark
  and light landing pages, a phone landscape town, the phone toast editor, a dark host game lobby
  and a dark phone vote. `tools/a11y.ts` audits dark landing, dark host question, dark phone
  answers and reduced motion. Four full seasonal runs (Valentines, Easter, Halloween, Christmas)
  each captured 50 screens with 0 findings.
- **Host handover dialogs:** added `tools/e2e-handover.ts` (`bun run e2e:handover`) to verify the
  host-vote and new-host-promo dialogs fit a phone, vote correctly and dismiss. Eyeballing it found
  the generic `.oven button` skin overriding the modal palette; modal.css now restores the cream
  vote rows, green primary button and gold secondary button with readable counts.
- **Pillow-only art tools:** `tools/art/asset-check.py` and `tools/art/cut-town-props.py` no longer
  import NumPy or SciPy. `bun run art:check -- public/art/swing-frame.webp --kind prop` runs and
  reports PASS/WARN checks.
- **Coverage:** new gallery rows in `artifacts/runs/2026-12-22-status/gallery.html` include the
  new dark/light/landscape/editor shots and the handover modal shots (39 and 40).

## Verification

- `bun run check`: clean
- `bun run test`: `355 pass, 0 fail`
- `bun run test:integration`: `15 pass, 0 fail`
- `bun run screens`: `50 screens, 0 findings`
- Seasonal screen runs (`THEME=valentines|easter|halloween|christmas`): each `50 screens, 0 findings`
- `bun run a11y`: `Accessibility audit passed.` (14 audited states including dark and reduced motion)
- `bun run e2e:counter`, `e2e:game`, `e2e:town`, `e2e:trivia`, `e2e:estimate`, `e2e:handover`: all passed
- `bun run playtest`: passed in 48 s, rooms of 8/30/60, 0 drops
- `bun run plans`: 15 plans, 0 problems; `bun run packs:check`: packs ok
- `bun run art:check -- public/art/swing-frame.webp --kind prop`: Pillow-only, exit 0
- Evidence: default gallery in `artifacts/runs/2026-12-22-status/`, handover shots
  `artifacts/runs/2026-12-22-status/39-phone-host-vote.png` and
  `artifacts/runs/2026-12-22-status/40-phone-host-promo.png`.

## Not done (bigger, not small fixes)

- Move the Appearance control onto an in-world town object (M9 item, still open).
- Upstream shared vote bar, timer, player chip and room code components to GRAIN; name motion
  tokens across screens.
- Remaining 13 games, unplaced buildings, post office/cellar interiors and release tasks.
