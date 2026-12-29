---
date: 2026-12-29
kind: independent audit
scope: whole repository, running app, tests
method: formed from code, a live wrangler dev on :8801, a WebSocket probe and the browser pane. plans/m10-harden-the-vibe-code.md and artifacts/runs/ were read only at the end.
edits: none to the repository except this file. Dev server and probe bots were stopped by pid.
---

# Fresh audit of TOAST, 2026-12-29

## Verdict

The rules layer is better than "vibe-coded" suggests: pure functions, own-property lookups, clamped
numbers, validated enums, escaped output, 408 passing tests. The weak side is everything around
the rules. The server trusts every connected socket to behave. Anyone who knows a four-letter code
can take over a room, and one client can make the Durable Object push megabytes to everyone. The
host and phone pages each pull about 7 MB in 250 requests. The tests are strong on rules and have
no adversarial case at all.

## Gate output (verbatim)

`bun run check`:

```
$ tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.test.json && tsc --noEmit -p tsconfig.integration.json
```

(exit 0, no output)

`bun run test`:

```
$ bun test src
bun test v1.3.14 (0d9b296a)

 408 pass
 0 fail
 2500362 expect() calls
Ran 408 tests across 15 files. [10.64s]
```

`bun run a11y`: see the end of this file; the full output is pasted there.

## Ranked findings

### 1. HIGH: any stranger can take over a room's host seat
- Where: src/room.ts:566-571 (schedule election on a phone connect when no host is present), src/room-state.ts:335-357 (`voteHost`, `electionWinner` needs only more than half of online players), src/room.ts:643-648 and :505-523 (`handOverTo` mints a fresh host key and sends it to the winner).
- Evidence (probe against wrangler dev): created a room, never opened a host screen, connected one phone as "Mallory", waited 24 s, sent `vote_host` for itself. Result: `promo key delivered to stranger: true`. A host screen that is merely closed for 20 s (laptop lid, tab crash, Wi-Fi blip) gives the same opening.
- Why it matters: a room code is the only secret. With one online player the majority is 100%. With many phones the attacker can open up to MAX_PLAYERS (200) sockets with distinct pids and outvote real players.
- Fix: elect only among players who have been seated for some minimum time and were present before the host left, cap joins per IP or per minute, make a hand-over require the old host's key or an explicit host-approved "pass the host" action, and never elect when the room has a host key and the only voters joined after the host dropped.

### 2. HIGH: no rate limit, size cap or connection cap anywhere
- Where: src/room.ts:575 (`webSocketMessage`), src/worker.ts:17-31 (`POST /api/rooms`), src/room.ts:525-573 (socket accept).
- Evidence: one socket sent 3,000 `bump` messages; a second observer received 2,647 full-screen pushes (1,621,848 bytes) in 3 s. Each `bump` runs `save()`: a storage put plus a push to every socket. 50 `POST /api/rooms` in 0.94 s all succeeded (each writes Durable Object storage). A 900,000-byte `join` and `act` frame were accepted and parsed. A grep for rate, throttle, maxPayload and byteLength in non-test source returns nothing. Walking and arena messages have a per-message step cap but no clock, so a client can move at any speed by sending faster, including into vote circles.
- Why it matters: the room cost model in the comments (soft pushes, vote fan windows) is defeated by one client. Cloudflare bills the requests and the storage writes.
- Fix: a token bucket per socket in the DO (for example 30 messages per second, burst 60, close with 1008 on abuse), a 4 KB cap on raw frames before `JSON.parse`, a cap on sockets per room, a cooldown inside `bump`, and a per-IP limit on room creation (Workers rate limiting binding or a Turnstile token).

### 3. MEDIUM: room codes are guessable and enumerable
- Where: src/room-state.ts:96-101, src/worker.ts:20, src/worker.ts:42-49.
- Evidence: 19 letters to the fourth is 130,321 codes, drawn with `Math.random`. `GET /api/rooms/XXXX` answers 204 or 404 with no limit, so every live room can be listed in minutes. Joining needs no password.
- Fix: this is a design choice for a party game, but state it in the docs. Mitigate with the rate limit above, `crypto.getRandomValues` for the code, and an optional room lock the host can switch on once everyone is in. Remove or limit the status endpoint.

### 4. MEDIUM: 250 requests and about 7 MB on every host and phone load
- Evidence (browser pane, performance entries): host page 250 resources, 7,296 KB encoded; phone page 250 resources, 7,042 KB. Largest items are forest art at 224-304 KB each. On a Christmas room the page also loaded the halloween (6), easter (4) and valentines (4) art files: 207 webp requests in total. The town scene HTML is 215 KB (town-scene.html, host.html, phone.html all 215-218 KB, generated with about the same content three times). The landing page, in contrast, is 12 requests and 132 KB.
- Why it matters: phones on mobile data join a game night. First paint sits behind a "Toasting the town..." overlay.
- Fix: load only the active season's sheets, lazy-load the arena and room interiors, give phones a lighter scene, and share one town-scene template instead of three 215 KB copies. `styles/*` and `town/*.js` at `max-age=300` mean a return visit re-fetches every five minutes; fingerprint them and cache for a year.

### 5. MEDIUM: a test that cannot catch the bug it names
- Where: src/town-labels.test.ts:10-31.
- Evidence: it estimates label width as 22 world units per letter and passes. On the live host at 1211x908 the labels "Estimate It" and "Trivia", "Who Said It" and "On the Scale", and "Bad Answers" and "Who Broke Prod" visibly run into each other. At 1920x1080 "Estimate It" and "Trivia" still touch and "Trivia" is cut by a tree. Label size is in screen pixels, the test works in world units, so it is blind to the host's scale.
- Fix: measure rendered label boxes in Playwright at two viewport sizes and assert no intersection, or drop the test so it stops giving false comfort.

### 6. MEDIUM: tests are all friendly-path; nothing adversarial
- Evidence: no test in src/room.test.ts or tests/integration/live.test.ts sends an oversized frame, a flood, a second host claim, or an election with a stranger. src/room.test.ts replaces `cloudflare:workers`, `WebSocketPair` and storage with fakes (src/room.test.ts:1-50), so hibernation, alarm ordering and real send failures are not exercised there; the one live suite (tests/integration/live.test.ts) is not part of `bun run test`, so the default gate never runs it. 50 `toBeDefined` or `toBeTruthy` assertions are scattered across the suite. src/tokens.test.ts has 2 `expect` calls and src/town-labels.test.ts has 1. `bun run test` takes 10 s, which is fine, but "408 pass" says nothing about the findings above.
- Fix: add the probe from this audit as an integration test, run `test:integration` in CI, and give the rules tests a mutation pass (for example Stryker) to see which assertions never fail.

### 7. MEDIUM: UX defects seen on the phone
- A tap meant to close the "How to play" card landed on the host-election dialog that replaced it a moment later, and cast a vote for Hana (the card showed Hana at 1). Modals swap under the finger with no guard delay.
- The join form is shown dimmed under the "Toasting the town..." overlay for about 5 s before it becomes usable.
- The title chip on the phone HUD clips ("Toast Town" cut at the right edge).
- The host panel (right side, 340 px) covers the east of the town on a 1211 px wide screen and hides vote circles there.
- Eleven buildings carry vote labels for games that are only "planned" (src/games.ts: 11 planned, 5 playable, counted by status). The map reads as unfinished and the labels are what overlap.
- Toasts and labels are small at 1080p (about 10 px label text); on a screen-shared call they will be hard to read.

### 8. MEDIUM: docs claim things the code does not do
- CLAUDE.md says state-types.ts is "a leaf". It imports ./town-map.json (line 5) and, mid-file at lines 214-216, ./trivia.ts, ./estimate.ts and ./stack-trace.ts. src/imports.test.ts:46 whitelists exactly those three so the test passes.
- CLAUDE.md says "worker.ts only routes". It mints room codes and host keys, retries on collision, and renders QR SVGs (src/worker.ts:17-49).
- CLAUDE.md names Sketchy and Coding Race as client-scripted games. Both are `planned` in src/games.ts and do not run.
- CLAUDE.md's command list omits `e2e:handover` and `e2e:answer-games`, which exist in package.json.
- README says the remaining eleven games are tracked elsewhere, while the town map labels them as destinations.
- Fix: correct the sentences or the code; do not whitelist the gap in a test.

### 9. LOW: dead, duplicated or leftover code
- `leave()` (src/room-state.ts:122) is called by tests only; the Durable Object never removes a seat except through `kick`. `stationsOf` (src/rooms.ts:57) is defined and never used. `lastError` (src/room.ts:414, set at :695) is written and never read.
- `VALID_HOST_KEY` is defined twice (src/room.ts:61 and src/helpers.ts:7).
- src/room.ts:186-235 keeps about 50 lines of legacy message names (`start_hot_takes`, `set_game`, `submit_take`, `vote`, `trivia_answer`, `estimate_submit`) "for existing clients/tests". No client in public/ sends them (grep over src, public and tools finds them in tests only). They widen the parser for nothing.
- The counter demo (`bump`, `counter`, `lastBump`, public/counter.html, the `counter` surface) is still in the production room state and is the exact amplifier in finding 2.
- src/room-state.ts does `export * from './state-types.ts'` and then imports 80 names again by hand (line 19); a barrel and a long import are both doing the same job.
- State, parse and `Msg` are three descriptions of one protocol (src/room.ts:18-42 and :109-237); adding a message means editing both, and nothing checks they agree.

### 10. LOW: smaller correctness and hygiene notes
- src/room.ts:586 calls `this.load('')`, which would create a room with an empty code if the stored state were ever missing on a live socket. Unreachable today because `fetch` refuses sockets for unknown rooms, but it is a trap.
- `persist` on soft saves is every 3 s (src/room.ts:444): an eviction can lose up to 3 s of positions. Harmless for walking, but the same debounce is applied to `jump`.
- Cookies and consent: none are used; localStorage holds the host key in clear text (public/host.html:78). Fine for a party game; say so in the docs, since a shared computer exposes the host seat.
- Repo weight: public/ is 16 MB (art 6.6 MB, rooms 8 MB); the prior plan records about 1 GiB of git history. Not verified by me.

### 11. Positives, so the report is not only noise
- Output escaping is consistent: every player string goes through `esc()` before it enters an HTML fragment or attribute (src/fragments.ts), and client-side `innerHTML` in public/town only receives static strings or validated avatar parts. I found no injection path.
- Seat ownership works: a join on a taken pid without the seat secret returns "That seat belongs to someone else." (probe confirmed).
- `Number.isFinite` and clamps guard estimate values, arena and walk coordinates; `playerOf` and `ownValue` use `Object.hasOwn`.
- The import-cycle test is real and fails on cycles. `bun run a11y` reports no axe violations on the pages it covers.

## What I could not verify
- Behaviour on real Cloudflare (hibernation, billing, `wrangler deploy`). Everything ran in local workerd.
- A real crowd: I ran 12 bot sockets plus a phone, not 60 or 150. `playtest` and `playtest:crowd`, `e2e:*` and `test:integration` were not run.
- Phone layout was checked on one 375x812 emulation in the Chromium pane, not on a real iOS or Android device; no screen reader testing; axe covers only what tools/a11y.ts opens (landing, builder, town, Category Clash, Stack Trace, Trivia; I did not see Hot Takes or Estimate It in its output) and cannot judge contrast over the painted town, focus order or touch targets.
- The pointer click that I used on the phone's "How to play" card may not reflect finger behaviour; the vote-under-finger issue was observed once.
- Finding 1 used a room whose host never connected. A real host that drops and returns inside 20 s is not exposed; the 20 s window is HOST_GRACE_MS (src/room-state.ts:266).
- I did not diff the Python art and town generators (tools/town, tools/art) or read the 5 game modules line by line.
- The tokens ceilings and the PANTRY plan files were not audited.

## Comparison with the earlier plan (read at the end)
plans/m10-harden-the-vibe-code.md audits structure: cycles, per-game wrappers, colour literals, the
town client split, docs, repo size. Those items look genuinely done and my import graph agrees. It
does not mention abuse resistance, the host election, rate limits, page weight or the label overlap,
and its "tests prove rules, not the product" row is the right instinct but is framed as "needs a
live session", not "needs adversarial tests". Its claim that state-types is a leaf is still only
true because the test whitelists three imports.

## Gate output: a11y (verbatim)
$ bun run tools/a11y.ts
ok   landing: no violations
ok   landing (dark): no violations
ok   landing (reduced motion): no violations
ok   avatar builder: no violations
ok   host start: no violations
ok   phone join: no violations
ok   host town: no violations
ok   phone town: no violations
ok   host town settings: no violations
ok   phone town settings: no violations
ok   host Category Clash lobby: no violations
ok   phone Category Clash lobby: no violations
ok   host Category Clash clue: no violations
ok   host Category Clash answering: no violations
ok   phone Category Clash answer: no violations
ok   host Category Clash reveal: no violations
ok   phone Category Clash reveal: no violations
ok   host Stack Trace lobby: no violations
ok   phone Stack Trace lobby: no violations
ok   host Stack Trace question: no violations
ok   host Stack Trace answering: no violations
ok   phone Stack Trace answers: no violations
ok   host Stack Trace reveal: no violations
ok   phone Stack Trace reveal: no violations
ok   host Trivia lobby: no violations
ok   phone Trivia lobby: no violations
ok   host Trivia question: no violations
ok   phone Trivia answers: no violations
ok   host Trivia question (dark): no violations
ok   phone Trivia answers (dark): no violations

Accessibility audit passed.
