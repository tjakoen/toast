---
title: Give Hot Takes a home in The Oven
date: 2026-12-19
plan: m1-rooms
status: partial
lane: gated
gates: pass
scope: [src/, public/, tools/, design/, docs/, plans/, artifacts/]
verifiedBy: Local Wrangler browser suites, Bun tests, and a Playwright check of both town views
doctor: 20 checks, 0 failing, 1 due; carries the missing AGENTS.md symlink warning
---

# Give Hot Takes a home in The Oven

The host and phone now use the town’s painted Oven, warm frames, and a clearer hierarchy
for the take, voting controls, and reveal. Light, Dark, and System are browser preferences.
The town prototype follows the same preference and dims its ground art in Dark.

Between games, the host can choose The Oven or Christmas. A room fragment carries the
shared preset to the host and every phone. Christmas adds a pine-lit banner with a
snowflake and changes the five Classic takes. Split Decision keeps its player-written takes.

## Gate output

```text
$ python3 tools/town/gen.py
ok
$ tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.test.json
bun test v1.3.14 (0d9b296a)

 106 pass
 0 fail
 447 expect() calls
Ran 106 tests across 3 files. [38.00ms]
11 plans, 0 problems
OK
24 pages, 0 problems
OK
20 checks, 0 failing, 1 due
OK
ok appearance survives a reload
ok the room theme reaches every phone without changing local appearance
ok Christmas supplies the Classic take on the host and phone
ok after five classic rounds Ana has 500 (5 x majority +100)
ok Split Decision added 1000: author 300 twice, voter 100 four times
ok no page errors (none)
E2E game passed: room FQGV
E2E counter passed: 20 phones, room NKWT
ok town host darkens its ground when Dark is selected
ok town phone darkens its ground when Dark is selected
```

## What needs human eyes

- [Host prompt](2026-12-19-oven/01-oven-christmas-host-prompt.png) and
  [host reveal](2026-12-19-oven/03-oven-christmas-host-reveal.png): judge the hierarchy on a shared call.
- [Phone voting](2026-12-19-oven/02-oven-christmas-phone-vote.png) and
  [Split Decision writing](2026-12-19-oven/04-oven-split-decision-writer.png): judge the controls at phone size.
- [Town host](2026-12-19-oven/05-town-host-dark.png) and
  [town phone](2026-12-19-oven/05-town-phone-dark.png): judge the night palette.

## What was not done

The live team session still requires the first deployment, and push and deploy remain
owner-gated. M2 stays behind M1. Easter, content packs, and shared
room state in Toast Town are still planned.

## Showcase follow-up

The host invite now shows a real room QR code and a phone link. The host lobby shows who
is ready, the phone confirms when a seat is held, and vote buttons use a symbol and a label.
Halloween adds witch hats, a moon, and five Classic takes. The final browser run verified
the invite and season switches and played both Hot Takes modes. All 106 unit tests passed.

[Eight updated screenshots](2026-12-19-showcase/) include host setup, phone join, Christmas
prompt and reveal, phone voting, the Split Decision writer, and the Halloween lobby and phone.

```text
 106 pass
 0 fail
 448 expect() calls
Ran 106 tests across 3 files. [42.00ms]
ok the host invite opens the current room on a phone
ok the room QR renders on the host invite
ok Halloween reaches the phone and updates the lobby
E2E game passed: room GDCM
```
