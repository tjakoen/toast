---
title: Restyle the host, phone and home hub after the seasonal showcase
date: 2026-12-19
plan: chat-2026-12-19-ed47bb82
status: done
lane: gated
gates: pass
scope: [public/, artifacts/]
verifiedBy: bun run e2e:game with screenshots, Bun tests, and a manual pass in the browser pane
---

# Restyle the host, phone and home hub

The reference was the seasonal showcase the owner supplied. It is a mockup built on Tailwind with hardcoded colors, so nothing was copied from it. Its ideas were rebuilt on the TOAST tokens in a new shared layer, public/styles/bakery.css, and no rule, fragment or test changed.

## What changed

- Plaques now have a dark edge, a gold crust ring, a soft top highlight and a floor shadow. The banner, the host stage, the phone stage and the entry cards use them.
- The take, the result bars, the seats and the join strip are carved into the plaque. Light mode gets a warmer inset token so the dark ink stays readable.
- Buttons have a thick base and press down. Agree is matcha and Disagree is jam in every season, and the chosen vote is pressed in with a ring.
- The room code reads as four wooden tiles. The page script builds the tiles, so the fragments are untouched.
- The home page is a hub of three plaques (Hot Takes, Toast Town, Build your toast) with a host button and a phone button each.
- Christmas gets a candy cane edge on the banner and a faint stripe on the stage. Halloween gets a cobweb corner. Both only add trim, so layout never moves.
- A fade-in on each screen was tried and removed. It replayed on every pushed fragment and made vote counts flicker.

## Gate output

```text
bun run check: exit 0
bun test: 106 pass, 0 fail
bunx proof check: 12 plans, 0 problems
bunx pantry check: 24 pages, 0 problems
bunx wrangler deploy --dry-run: Total Upload 103.65 KiB, gzip 26.83 KiB
```

The browser suite played five Classic rounds and six Split Decision rounds against the new styles, with refreshes. Its last lines:

```text
ok Ben refreshed mid-game and kept his 1000 points
ok Split Decision added 1000: author 300 twice, voter 100 four times
ok no page errors (none)
E2E game passed: room HNMH
```

Screenshots are in artifacts/runs/2026-12-19-bakery/: host entry, phone join, Christmas prompt, vote and reveal, Split Decision writer, Halloween lobby and ready.

## Not done

- The town pages (public/town and public/avatar.html) keep their own look and were not restyled.
- The showcase also has a phone chassis frame, a theme customizer and per-season fonts (Fraunces and Fredoka). None of those were taken: the frame suits a mockup, and the fonts would add a web font load.
- No axe scan, so contrast is judged by eye in dark and light.
- The suite ran Christmas and Halloween only through the e2e path; I did not look at a Halloween reveal screen on the host.

## Needs your eyes

- Whether you want the showcase fonts. They change the feel more than any color does.
- The Halloween cobweb is subtle on purpose. Say so if you want it louder.
- The plan file for this run was opened by the auto-plan hook, because a claim made with a made-up session id was not recognized earlier. It now holds this work.
