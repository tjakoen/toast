# Playtest red since the socket limits

## Cause
- The message limit in src/limits.ts closes a flooding socket with 1008. The playtest's scripted spammer floods on purpose, and the playtest counted its disconnection as a lost player. In the CI runs read, this was the only playtest problem.
- The fix is in tools/playtest.ts: the cut-off is now required, and any other disconnection still fails. The limits are unchanged.
- src/limits.test.ts now holds that a 100 a second sender is cut off and a busy phone is not.

## Not established
- "The socket did not open in 8 s" appeared locally (the deploy report, and one run in this session) but not in the CI logs read, and not in the later local runs, including about 15 room sizes' worth on the main checkout. Its cause is unknown.
- htmx does not reconnect a socket closed with 1008. A phone that flushes more than 60 queued messages after a network stall would be cut off and stay off. Not reproduced.

## Gate output
```
$ bun run check
$ tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.test.json && tsc --noEmit -p tsconfig.integration.json
$ bun run test
 430 pass
 0 fail
Ran 430 tests across 17 files. [4.19s]
$ bun run playtest
ok     8 players
       errorFragments       5
       drops                0
ok    30 players
       errorFragments       0
       drops                0
ok    60 players
       errorFragments       44
       drops                0
Playtest passed in 43 s.
```

touched: tools/playtest.ts, src/limits.test.ts, this report
scope: playtest fix
verifiedBy: none, no second reader
unpushed: 1 commit
doctor: 0 failing at session start
