# Full audit, 2026-12-22

Audit of `main` at `06e33ef`, combining a full gate run, a read-only independent reviewer pass
and a static check of code, assets, map data and docs. Nothing in this audit changed application
code.

## Gate results

| Gate | Result |
|---|---|
| `bun run check` | Clean |
| `bun run test` | 294 pass, 0 fail, 2631722 expect calls, 9 files, 4.44 s |
| `bun run test:integration` | 14 pass, 0 fail, 33 expect calls, 9.43 s |
| `bun run e2e:counter` | Passed, 20 phones, room PJCB |
| `bun run e2e:game` | Passed, all checks including refresh, Split Decision and error states |
| `bun run e2e:trivia` | Passed, 3 questions and return to town |
| `bun run e2e:town` | Check sequence passed (`E2E town passed: room JNFJ`), then process exited 1 with an uncaught `TargetClosedError` after browser close; tooling bug, see F16 |
| `bun run a11y` | All 10 audited screens pass with zero violations |
| `bun run screens` | 33 screens, 0 findings (tool does not fail on findings, see F16) |
| `bun run playtest` | Passed in 44 s, rooms of 8/30/60, 0 drops; 60 p95 convergence 68 ms |
| `bun run playtest:crowd` | Passed at 150 players in 46 s, 0 drops; convergence p95 134 ms, echo p95 232 ms |
| `bun run plans` | 15 plans, 0 problems |
| `python3 tools/art/room-pack.py bakery --check` | Not run: local Python lacks numpy/scipy (`ModuleNotFoundError: numpy`); docs list those as requirements |

Machine load average during the audit was about 120.

## High findings

1. **A solo Library vote leaves the town vote stuck and the alarm retrying.** One online player
   can open a vote and stand in the Library circle; `finishTown` calls `launchTrivia` which throws
   "Trivia needs at least two players". `closeTown` throws, `alarm` catches it and reschedules the
   same expired `townEndsAt`, so it retries. The host's `town_skip` fails the same way.
   (`src/room-state.ts:429-459`, `src/room-state.ts:923-929`, `src/room.ts:402-426`)
2. **Seat authentication is still optional for existing secretless seats.** A missing or invalid
   seat secret both arrive as absent, and `join` only authenticates a seat that already holds a
   secret. Legacy seats created before seat secrets remain claimable by public player id, and the
   joiner inherits the old socket's score and voting identity. (`src/room.ts:92-95`,
   `src/room.ts:522-540`, `src/room-state.ts:298-313`)
3. **A deadlocked host election can cover every phone indefinitely.** The election has no expiry
   and the dialog has no dismiss. A split vote or absent voters leaves it covering the game while
   timed phases advance behind it. A new phone connection also overwrites `electionDueAt` with a
   later deadline instead of keeping the earliest one. (`src/room-state.ts:551-566`,
   `src/room.ts:205-211`, `src/room.ts:491-495`, `src/fragments.ts:652-662`,
   `public/play.html:253-259`)

## Medium findings

4. **The phase countdown can oscillate instead of counting down.** `clock.js` observes all body
   child-list mutations, including its own badge text updates, and recalculates the server offset
   against a stale `data-now` each time. With no new room frame it can alternate between 60s and
   59s. The Trivia e2e only checks a number is present. (`public/town/clock.js:10-27`,
   `tools/e2e-trivia.ts:88-93`)
5. **Disconnects leave phones stale and skip auto-reveal.** Disconnects push only to host and
   counter screens (even in small rooms), so phones keep departed toasts, old Split author state
   or an outdated election roster. If the last unanswered player drops, auto-reveal is not
   reevaluated; with auto-advance off the host must click. (`src/room.ts:268-278`,
   `src/room.ts:593-613`, `src/room.ts:629-651`, `src/room-state.ts:502-527`)
6. **A returned host can leave a stale election modal after hibernation.** Election state persists
   in storage, but the record of which phones show the vote is an in-memory `WeakSet`. After a
   fresh Durable Object instance reclaims host, no clearing frame is sent. (`src/room.ts:176-180`,
   `src/room.ts:239-247`, `src/room.ts:347-348`, `src/room.ts:513-519`)
7. **Arena stun can stick and station actions are unreachable in the client.** The stun flag is
   only refreshed when a server frame arrives, so a stationary dazed player can stay visibly
   stunned past the 800 ms timeout. The HUD shows "E · ring the bell" with empty hands, but
   `useItem` returns early when `!me.item`, so `use` is never sent for a station.
   (`src/room.ts:364-386`, `src/fragments.ts:85-98`, `public/town/arena.js:221-228`,
   `public/town/arena.js:276-303`, `public/town/arena.js:339-343`, `src/arena.ts:146-155`)
8. **Town hides the only control that frees disconnected seats, and start checks disagree.**
   Host fragments render Remove buttons for offline seats, but town CSS hides the seat list; a
   room clogged with offline seats cannot reach the lobby to clear them. Split Decision and
   Trivia start rules count reserved offline seats while the town buttons count online players,
   so the engine can accept a start the UI would not offer. (`public/styles/host-page.css:67`,
   `src/fragments.ts:320-325`, `src/fragments.ts:379-413`, `src/room-state.ts:304-308`,
   `src/room-state.ts:701-728`, `src/room-state.ts:923-925`)
9. **Full stage replacement can erase a Split Decision draft and focus.** Ordinary joins and
   election updates send a full stage to the writer, replacing the textarea and losing its text;
   active vote buttons and host controls lose keyboard focus. Global Space handlers in town and
   arena also intercept Space when a button is focused. (`src/room.ts:272-285`,
   `src/room.ts:540`, `src/room.ts:567-571`, `src/fragments.ts:515-518`,
   `src/fragments.ts:549-554`, `public/town/town.js:811-819`, `public/town/arena.js:328-355`)
10. **First-time join can be dismissed into a dead end.** Escape closes the join modal even
    though its close buttons are hidden and "My toast" ignores requests until joined; a refresh
    is needed to get the form back. (`public/styles/modal.css:56-57`, `public/play.html:187-199`,
    `public/play.html:253-257`)
11. **Older stored rooms can load without a recovery path.** A pre-key room hydrates with a null
    host key that cannot be claimed, and phone connect only starts an election when a key exists.
    A pre-timer room already in a timed phase hydrates with auto-advance on but no deadline.
    (`src/room-state.ts:238-262`, `src/room-state.ts:464-470`, `src/room.ts:491-494`)
12. **Unverified runtime risks.** Crowd votes above 16 sockets are acknowledged before the
    deferred storage write, which swallows failures; the soft-update loop still computes
    proximity, renders and compares strings per socket on each dirty tick. The town loader has no
    recovery UI if the scene fetch fails, arena scene load has no rejection handler, and there is
    no CSP header in `public/_headers`. (`src/room.ts:298-321`, `src/room.ts:364-395`,
    `public/town/town.js:929-934`, `public/town/town.js:984-993`, `public/town/arena.js:73-85`,
    `public/_headers:1-12`)

## Low findings, assets and consistency

13. **Two enlarged rings overlap blocked footprints.** With every ring standardised to 110x60,
    Bandstand and Toastie Hall overlap their building footprints slightly; their centres are
    clear and the other rings are clear. The unit test checks only centres. (`src/town-map.json`,
    `src/room-state.test.ts:506-508`)
14. **Trivia catalog and host reveal still overstate the shipped game.** The catalog advertises
    teams above 30, up to 25 rounds, a configurable timer and packs; the shipped game is one
    individual 15-question deck with 3 to 12 rounds and fixed scoring. The host reveal marks the
    correct answer by styling only, while phones get explicit text. (`src/games.ts:70-74`,
    `src/games.ts:183-187`, `src/room-state.ts:913-915`, `src/fragments.ts:167-171`,
    `src/fragments.ts:299`)
15. **Docs are stale in places.** `docs/HANDOFF.md` still says Trivia has no browser e2e and says
    the town has not been wired to the socket; `docs/room-kit.md` and `docs/engine.md` carry old
    "still to do" notes. (`docs/HANDOFF.md:48-64`, `docs/engine.md:27`, `docs/room-kit.md:54`)
16. **Browser tooling can pass while hiding regressions.** `screens.ts` logs findings without
    failing, filters console errors mentioning fonts or 404s, and reads hidden stage text;
    `a11y.ts` logs page errors without counting them; CI runs only check, unit and integration,
    not browser or accessibility gates. `e2e:town` creates an unawaited 40 s `doorP` evaluation
    even when screenshots are off; when the run finishes sooner and the browser closes, the
    rejection surfaces after "passed" and gives exit code 1. (`tools/screens.ts:30-45`,
    `tools/screens.ts:185-188`, `tools/a11y.ts:41`, `tools/a11y.ts:91-98`,
    `.github/workflows/ci.yml:17-20`, `tools/e2e-town.ts:165-180`)
17. **Map and asset gaps that remain after the consistency pass.** The town now has uniform
    110x60 rings, constant-size labels, a clean current minimap, signs for every placed building
    and 18 dead art files removed (1.29 MB). Still open: three unplaced games have no building or
    ring (Name That Stack Trace, Commit Message Roulette, Coding Race), Gossip Cafe hosts two
    catalog games (Who Said It and Two Truths) with one circle and one title, and arena items are
    still emoji (pepper and butter). New art is not needed for Hot Takes or Trivia; it is needed
    when those gaps are closed.

## Recommended order before the next games

1. Fix the High findings: solo Library vote fallback, legacy seat authentication, and host
   election expiry/dismiss/earliest-deadline handling.
2. Fix the countdown offset bug, stale election clearing after hibernation, disconnect fan-out
   and auto-reveal reevaluation.
3. Fix arena stun/station interaction, keyboard/Space and draft focus preservation, first-join
   Escape, and offline-seat removal from town.
4. Tighten tooling: fail `screens`/`a11y` on findings and page errors, fix `e2e:town` exit, add
   browser and accessibility gates to CI where practical, and update stale docs/catalog text.
5. Reconcile the town map: adjust Bandstand/Toastie Hall ring fit or sizes, decide shared
   Gossip Cafe voting, and plan art/rings for the three unplaced games.
