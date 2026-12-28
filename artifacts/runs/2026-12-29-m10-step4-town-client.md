# M10 step 4: split the town client

Date: 2026-12-29. Plan: plans/m10-harden-the-vibe-code.md.

## What changed

- public/town/town.js (1,116 lines in one function) is now eight ES modules plus a state file, each
  under 255 lines: town.js (entry), town-core, town-state, town-avatars, town-people, town-sync,
  town-view, town-walk and town-hud. docs/town.md lists what each does.
- The split was made with a one-off script that used the TypeScript compiler to find every top-level
  binding, assign it to a module by section, generate the import lines, and rewrite the 22 variables
  that are reassigned (meta, stage, cam, people, sock and so on) to properties of one shared object S.
  The code inside the functions is otherwise unchanged. The script was not committed.
- host.html and play.html load town.js as a module script. A page without the town mount does nothing,
  as before.
- src/town-files.test.ts fails on any town script over 400 lines and on an import of a missing file.
  assets.test.ts and tokens.test.ts follow the moved code.

## Result

Gates: bun run check clean, bun run test 399 pass 0 fail. Browser: e2e:town (4 of 5 runs passed, see
below), e2e:game, e2e:trivia, e2e:estimate, e2e:handover, e2e:answer-games and a11y all passed.

## Not done

- The first e2e:town run after the split failed at a check in tools/e2e-town.ts and I did not capture
  which one. Four later runs passed. It may be a flaky test or a race the split made worse; run it a
  few more times before relying on it.
- arena.js is still 532 lines. Its start-up order is interleaved (style injection, listeners and a
  load call between function definitions), so it needs a careful split of its own.
- No screenshots were taken. This change should not alter pixels, and the e2e runs show no page
  errors, which is not the same as a visual comparison.
