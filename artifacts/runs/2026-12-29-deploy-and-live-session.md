# Deploy and live session

Date: 2026-12-29 (the playtest files are dated 2026-12-28, which is the same moment in UTC).
Plan: plans/m10-harden-the-vibe-code.md, step 5, and plans/m1-rooms.md.

## What was done

- bunx wrangler deploy from main at 8b8b2bb. 348 assets, 278 KiB (63 KiB gzipped), Worker startup
  15 ms, bindings ROOMS (Durable Object) and ASSETS. URL: https://toast.tjakoen-s.workers.dev,
  version 58559864-b765-4701-b074-dddb89abb0b7.
- Smoke test: the landing page, the town and arena module scripts and an art file answered 200 with
  the right content types. host.html and play.html answer 307, which is the site redirecting to the
  versions that carry a room code, not an error.
- Scripted live session with bun run playtest pointed at the deployed URL (TOAST_URL), real
  network from Angeles City to the Manila edge.

## Results

| Run | Outcome |
|---|---|
| First POST /api/rooms after the deploy | Cloudflare error 1101 (Worker threw). The next six identical requests, and the tail log, were clean. Cause not found; most likely first use of the new Durable Object right after the deploy. |
| 8 players alone | passed, echo p95 191 ms, 0 drops |
| 8, 30 and 60 at once | 8 ok, 60 ok (echo p95 227 ms, 0 drops), 30 FAILED: the host had no advance button to press |
| 30 alone, local | passed |
| 30 alone, live, twice | passed both times (game frames about 7.5 per second) |

## What this does and does not show

- The deployed Worker holds rooms of 8, 30 and 60 scripted players at once with no drops, and a
  full Hot Takes game plays through on it, three times out of four for the 30-player room.
- The one 30-player failure is unexplained. The record has only the problem line, so I cannot say
  whether the game never started (players did not reach the vote circle in time on real network
  latency) or the host screen missed its button. It did not recur in three more runs of the same
  size. Treat it as a flaky check until it is shown otherwise, and watch for it in the first real session.
- This was a scripted session, not the team. The M1 gate (one full session with the team, nobody
  stuck after a refresh) and the M7 gate (a 16-person session picks a game by walking) are still open.
- The public URL is now live and serves the art. ADR 0004 (art terms) is still proposed.

## Next

Send the team the URL, run one real session, and note anything that breaks here.
