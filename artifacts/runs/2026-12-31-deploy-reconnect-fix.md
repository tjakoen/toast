# Deploy of the playtest and reconnect fixes

## What happened
- Ran bun run deploy from main at 9c1dd46. Version 1ac59f1a-d71e-4d5e-afdf-4f3154cd6197.
- CI passed on 131080a and on 9c1dd46 before the deploy.
- Smoke check against https://toast.tjakoen-s.workers.dev: one room, a host and three phones.

## Smoke output
```
landing 200
3 joined
rejoin open, closed = null
```

## Not done
- The rate limit cut and its 1013 retry were not exercised on the live site.
- Nothing was tried on a real phone.

touched: this report and the live play row in docs/HANDOFF.md
scope: deploy and smoke check
verifiedBy: none, no second reader
unpushed: 1 commit
doctor: 0 failing at session start
