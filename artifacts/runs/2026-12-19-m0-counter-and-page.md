---
title: M0 counter fragment, phone page and engine audit fixes
date: 2026-12-19
plan: m0-spike
status: partial
lane: gated
branch: main
scope:
  - src/
  - public/
  - plans/m0-spike.md
  - design/decisions/
  - artifacts/
touched:
  - public/counter.html
  - src/room-state.ts
  - src/room-state.test.ts
  - src/fragments.ts
  - src/fragments.test.ts
  - src/room.ts
  - src/render.ts
  - src/render.test.ts
  - plans/m0-spike.md
  - design/decisions/0005-copy-the-batch-engine-into-src.md
  - artifacts/reviews/2026-12-19-m0-spike-audit.md
  - artifacts/runs/2026-12-19-m0-counter-and-page.md
gates: pass
diffstat: 12 files changed, 726 insertions(+), 36 deletions(-)
unpushed: 5 | push is owner-gated
verifiedBy: independent reviewer subagent that did not write the port or this run, plus a two-socket wrangler dev check of the Durable Object broadcast
doctor: 20 checks, 0 failing, 2 due; carried worktree-isolation and AGENTS.md symlink warnings
---

# M0 counter fragment, phone page and engine audit fixes

The first open M0 step was a test page where 20 phones bump one counter. This run added the
counter rules, rendered the counter fragment through the ported BATCH engine, added
public/counter.html, asked for an independent audit of the engine port, and fixed what the audit
found. The second open step, the first wrangler deploy, was not run: it is outward-facing and
waits on Tjakoen's yes.

## What changed

- Counter rules in src/room-state.ts: RoomState gains counter and lastBump. bump(state, id, now)
  raises the counter by one, records who bumped and when, and throws RoomError for a player who
  never joined. hydrate fills both fields for a room stored before the counter existed.
- Counter fragment rendered through createRenderer in src/fragments.ts from the bundled string
  template t-counter, with data-field bindings for the count and the last bumper. counterUpdate
  renders it alone and roomUpdate carries the town fragments, a cleared error line and the
  counter. Nothing in fragments.ts builds the counter markup by hand.
- RoomDO in src/room.ts parses a bump message, calls the rule, saves, and broadcasts roomUpdate
  to every socket. A socket that connects receives the current fragments immediately. The Durable
  Object still only stores and broadcasts.
- public/counter.html is the phone test page: room code from ?code=, htmx 2.0.4 and the ws
  extension from jsdelivr, ws-connect to /room/CODE/ws, join and bump forms using ws-send, and the
  players, leader, toast-error and counter targets for out-of-band swaps.
- plans/m0-spike.md ticks the counter test page step. M0 stays doing because the deploy step is
  open, so PLAN.md is unchanged.
- Engine fixes from the audit in src/render.ts (commits e42fc1a and 046a84b): workerd attribute
  encoding decoded once per runtime, prop-attr URLs and event handlers and srcdoc refused under
  one destination policy shared with data-bind, prop-as restricted to an allowlist, per-pass slot
  markers, quote-aware self-closing expansion that skips script and style bodies, strict missing
  data scopes reported, component names validated, list-valued URL attributes checked token by
  token while single URLs keep their spaces, and the HTML4 named entity table decoded.

## Gate output

bun run check:

```
$ tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.test.json
```

bun test:

```
bun test v1.3.14 (0d9b296a)

 59 pass
 0 fail
 251 expect() calls
Ran 59 tests across 3 files. [32.00ms]
```

bunx proof check:

```
11 plans, 0 problems
OK
```

bunx pantry check:

```
24 pages, 0 problems
OK
```

Local Durable Object check (bunx wrangler dev on 127.0.0.1:8788, two WebSocket clients in a room
code QWXZ):

```
initial counter 0: true
A and B both see count 2: true
last bumped by escaped name in counter: true
A last counter block: <div id="counter" hx-swap-oob="true" class="counter">
  <p class="counter-label">Toasts raised</p>
  <output class="counter-value" data-field="count">2</output>
  <p class="counter-by" data-field="by">Last bumped by &lt;b&gt;Bo &amp; "x"&lt;/b&gt;</p>
</div>
```

The same local server returned 200 for /counter.html. A scratch workerd probe also confirmed
that the audit fixes hold under wrangler dev: prop-text renders &copy; as the character and
escapes &amp; once, href="/room/Team Toast" survives, prop-attr-href javascript: is dropped and a
literal <x-item /> inside a script body is untouched.

## What was not done

- wrangler deploy was not run. The run stopped before the outward-facing first deploy, as the
  plan asks, and needs Tjakoen's yes.
- The 20-phone bump was not driven in a real browser and not on the deployed URL. Local
  verification used two WebSocket clients against wrangler dev and inspected the served page.
- No screenshot: this change does not touch the town or any visual design beyond the test page.
- The auditor re-review outcome is in artifacts/reviews/2026-12-19-m0-spike-audit.md. The audit
  closed every blocking finding over three rounds; two should-fix edges remain carried for the
  upstream BATCH return (forwarded literal entity spellings in child props, and raw-text scanning
  around textarea or quoted props).
- plans/adopt-grain-dashboard-v1.md and plans/adopt-grain-native-pwa-v1.md were left untracked.
- The pantry doctor warnings for worktree isolation and the missing AGENTS.md symlink were
  carried, not fixed in this run. The resume card in plans/m0-spike.md names the next deploy
  step.

## What needs human eyes

- The first deploy (bunx wrangler deploy) and the push of the local commits to GitHub both need
  Tjakoen's yes. Nothing was pushed.
- public/counter.html loads htmx 2.0.4 and htmx-ext-ws 2.0.2 from jsdelivr, like the GRAIN
  stylesheets already do. Whether to vendor them before M1 is a decision for Tjakoen.
- Whether the render.ts fixes go back to BATCH as the upstream PR docs/overview.md plans, or stay
  a TOAST-only copy for now.
