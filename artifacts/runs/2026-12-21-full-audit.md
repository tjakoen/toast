# Full project audit, 2026-12-21

This is the written record of the audit of UI, graphics, gameplay, performance and code health.
It was made against commit cf77a91. The follow-up run that fixes the findings is
`artifacts/runs/2026-12-21-audit-fixes.md`.

## Gates checked for the audit

- `bun run check` (three tsconfig projects): clean.
- `bun test src`: 261 pass, 0 fail, 9 files, 3.93 s.
- Not rerun for the audit: `bun run test:integration`, `bun run e2e:*`, `bun run screens`,
  `bun run playtest`. Their numbers below come from checked-in artifacts.

## Findings, ranked

1. **Only Hot Takes is playable.** `PLAYABLE` in `src/room-state.ts:30` is `['hot-takes']`; the
   other 15 catalog games are `planned`. `finishTown` always lands on Hot Takes whatever circle
   people stand in, so the town vote has no agency. Fix: ship a second lightweight game or make
   the host pick honest and label the other circles clearly.
2. **The Redaction font never loads.** Every page loads the GRAIN CDN stylesheet, whose
   `@font-face` points at `/fonts/redaction-*.woff2`. That resolves to
   `https://cdn.jsdelivr.net/fonts/...`, which returns 404, and `public/fonts/` does not exist.
   Fix: copy the four woff2 files from `node_modules/@tjakoen/grain/fonts/` into `public/fonts/`
   and declare local `@font-face` rules after the CDN stylesheet.
3. **A 150-player room does not hold up.** `artifacts/runs/2026-12-20-playtest-150.json`: join
   38.5 s, convergence p95 3,557 ms, echo p95 47,564 ms, 3 players lost, 6,336 error fragments.
   The nearby-toast filter already cut calm bandwidth to 6.4 KB/s. The remaining costs are
   sequential `await push` loops over every socket in `RoomDO.save`, full-view fan-out on joins,
   a storage write per vote and per join, and an extra hidden host-vote frame on every push.
4. **The host handover can strand the room.** After `handOver`, `room.ts` calls
   `tellPhones(false)` with no host screen present and does not re-arm the election. A majority
   created by a disconnect is never checked. The grace window is an in-memory `setTimeout` on the
   Durable Object, not a storage alarm, so eviction loses it.
5. **Contrast failures in shared UI.** `.tm-primary` in `public/styles/modal.css` is white on
   `--toast-matcha` `#8CC66A` at 2.02:1. Error text `#E8795F` on cream `#F7E7C4` is 2.34:1.
6. **Accessibility is unverified and incomplete.** No axe scan exists. Modals set
   `role="dialog"` and `aria-modal="true"` without moving focus, trapping Tab or restoring focus.
   The avatar picker lacks radio-group arrow keys and roving tabindex. The arena pad renders
   only under `@media (pointer: coarse)`, so touch laptops with a fine primary pointer lose it.
   `prefers-reduced-motion` is not honoured by the arena shake, flash, particle burst, town
   banner burst and several decorative CSS animations.
7. **Phone and host load is heavy.** `public/art` is 5.1 MB and `public/rooms/bakery` is 1.1 MB,
   247 image files. `town-scene.html` is about 177 KB with 151 image references (72 unique).
   About 50 files in `public/art` (roughly 1.6 MB) are unreferenced by runtime code.
   `apron-wide.webp` is 620 KB and `forest-top.webp` 232 KB. Each toast is 4 to 5 images plus a
   cloned x-ray copy, and `town.js` preloads and decodes every visible scene image before `ready`.
8. **Gameplay gaps.** Seasonal packs have 5 takes each but rounds go to 12, so a long game
   repeats. Two-player Split Decision leaves the author unable to score (`launchHotTakes` allows
   2; catalog minimum is 3). One-player Classic is allowed. There is no final podium or winner
   callout: the last score screen just says Finish game. Offline seats are never removed (no
   `leave` message is wired) and count toward `MAX_PLAYERS` and name uniqueness. The host vote
   progress line counts offline players as eligible.
9. **Front-end duplication and cache policy.** `host.html` and `play.html` carry large inline
   styles; `room.css` repeats declarations for the same selectors with conflicting values.
   `public/_headers` sets long cache only on `/art/*` and 5 minutes on `town.js` and
   `town-scene.html`. GRAIN CSS, htmx and htmx-ext-ws come from jsDelivr without SRI or local
   fallback.
10. **No CI.** There is no `.github` workflow; check, test, integration, e2e, screens and
    playtest are manual gates.

## Existing visual audit

`artifacts/runs/2026-12-21-audit-visuals-and-gameplay.md` lists 8 visual and gameplay findings.
Findings 1 to 4 were fixed in code; findings 5 to 7 were fixed in code but never re-screenshotted.
Rounds 2 to 5, Split Decision, seasonal themes live, sound, touch feel and a 30-plus room in a
browser remain unverified. The latest screenshots in `artifacts/runs/2026-12-19-status/` predate
the current board and room-kit work.

## Not verified by this audit

- Real phone hardware, mobile network and a production Cloudflare deployment.
- Screen reader or keyboard-only play.
- Whether a pending timer kept a hibernated Durable Object alive.
