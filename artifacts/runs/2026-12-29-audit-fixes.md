# Fixes from the fresh audit, 2026-12-29

Source: artifacts/audits/2026-12-29-fresh-audit.md (682877b).

| Finding | Result |
|---|---|
| 1 Host takeover | Fixed. A seat that joins while no host is connected is marked late and cannot vote in or win a host election. The integration test reproduces the audit's probe and fails without the fix. |
| 2 No limits | Fixed. A token bucket per socket (30 per second, burst 60, close 1008), a 4 KB frame cap (close 1009), a 400 socket cap per room, and per-address limits on room creation and status lookups. The per-address limit is held in memory per Worker isolate, so it slows a script but is not a hard global cap. |
| 3 Guessable room codes | Partly fixed. Codes now come from crypto.getRandomValues and the status lookup is rate limited. The code stays the only secret by design, now stated in CLAUDE.md. No host-switchable room lock was added. |
| 4 Page weight | Not done. Loading only the active season conflicts with ADR 0027 and needs the owner's decision. |
| 5 Blind label test | Fixed. The unit test is deleted; bun run e2e:labels measures rendered boxes at 1280x720, 1600x900 and 1920x1080 and found a real overlap, now fixed. |
| 6 Friendly-path tests | Partly fixed. Three hostile-client integration tests were added. CI wiring and a mutation pass were not done. |
| 7 Phone UX | Partly fixed. Dialogs ignore taps for 600 ms. The title chip clip, the host panel covering the east of the town, and small label text were not touched. |
| 8 Docs drift | Fixed in CLAUDE.md and README. |
| 9 Dead code | Fixed except leave() (tests only) and the counter demo, which stay. The legacy message names are removed and their callers migrated. |
| 10 Hygiene | load() no longer invents a room. The localStorage host key is now documented. |

Gates: check clean, test 416 pass, test:integration 18 pass, plans OK, e2e game, trivia, estimate, town, handover, answer-games and labels pass, a11y passes. Runs happened under a load average near 200, and e2e runs timed out several times before passing.

Found on the way: tools/playtest.ts and tools/e2e-game.ts still sent the removed legacy vote message; both were migrated.
