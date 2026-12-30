# Deploy of the look and feel changes

## What happened
- Ran wrangler deploy from main at b1d5302. Version 94c0299e-e188-4a3e-9ea2-1feaa20b9531.
- Checked https://toast.tjakoen-s.workers.dev: landing page, three phones joining and a first Trivia question, with no page errors.

## Gate output
```
 429 pass
 0 fail
```

## Open: CI is red on main
The playtest step fails, locally too: dropped players fail to reconnect ("the socket did not open
in 8 s") and error fragments pile up. The last green CI run was c415168 on 2026-12-29 and the first
failing one 0a9dee3, the same range that added the socket limits. The cause was not established.
The version live before this deploy already had the same server code, apart from the host panel
markup. The playtest numbers are in 2026-12-30-playtest-8-30-60.json.

touched: this report, two screenshots and the playtest result
scope: deploy and check
verifiedBy: none, no second reader
unpushed: 0 after push
doctor: 0 failing at session start

## Screens
- 2026-12-30-deploy-look-changes-landing.png and -board.png, both from the live site
