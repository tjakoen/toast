# A phone cut off after a network stall comes back

## Reproduced before the fix
A proxy held a joined phone's traffic to wrangler dev while it sent a step every 90 ms.

```
stall 3000 ms: open, 66 sent
stall 5000 ms: open, 88 sent
stall 6000 ms: CLOSED 1008, 99 sent
stall 8000 ms: CLOSED 1008, 121 sent
stall 15000 ms: CLOSED 1008, 198 sent
```

## Change
A seated player's first cut closes with 1013, which htmx retries. Decision record 0042.

## After
The same proxy run gives 1013 at 6, 8 and 15 s. play.html in headless Chromium, given 90 steps at once:

```
before ["join sent"]
after ["join sent","closed 1013","join sent"] sockets [ 3, 1 ]
```

## Gates

```
# check
$ tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.test.json && tsc --noEmit -p tsconfig.integration.json
# test
$ bun test src
bun test v1.3.14 (0d9b296a)

 433 pass
 0 fail
 2496736 expect() calls
Ran 433 tests across 17 files. [4.29s]
# int
$ bun test tests/integration
bun test v1.3.14 (0d9b296a)

 18 pass
 0 fail
 38 expect() calls
Ran 18 tests across 1 file. [12.80s]
# playtest
       convergenceP95ms     80
       convergenceMaxMs     140
       harnessLagP95ms      2
       errorFragments       88
       online               59
       drops                0

Playtest passed in 43 s.
```

## Not done
- Not tried on a real phone or on the deployed Worker. Nothing pushed or deployed.
- The browser check sent the burst from the page; the stall itself was reproduced with a socket client.
- A queued vote behind the burst is still lost, as is any step past the burst.
