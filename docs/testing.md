# Testing

TOAST is tested in five layers, from the fastest and narrowest to the slowest and most like a real room. Each layer answers a different question, and none of them replaces another.

| Layer | Command | What it proves | Needs a server |
|---|---|---|---|
| Unit | bun run test | The pure rules are right, and stay right under random play | No |
| Integration, in process | bun run test | The Worker and the room's Durable Object handle every message, with a fake Cloudflare runtime | No |
| Integration, live | bun run test:integration | The real Worker and real sockets agree with the in-process tests | Starts wrangler dev |
| Behavioral | bun run e2e:counter, e2e:game, e2e:town, e2e:trivia, e2e:estimate | A host and phones in real browsers do what a team would do | Starts wrangler dev |
| Playtest | bun run playtest | Many players at once, in rooms of different sizes, do not break the room | Starts wrangler dev |
| Accessibility | bun run a11y | axe-core passes the main static pages, town, Trivia screens and phone answer buttons | Starts wrangler dev |

## Unit

- src/room-state.test.ts and src/fragments.test.ts hold the rule and screen tests for joining, voting, Hot Takes and Trivia scoring, phase timers, auto-advance and auto-reveal, walking, the town vote and the arena.
- src/invariants.test.ts throws 300 seeded random rooms of 160 actions each at the rules: hostile names, wild coordinates, wrong host keys, stale votes, punches. After every step the room must still be a room (everyone on the map, scores whole and never shrinking, the arena inside its box, the state surviving a save and a load) and every screen must render without leaking markup. A coverage test fails if the random play never reaches a reveal or a punch, so the suite cannot go green by staying in the lobby.
- src/games.test.ts holds the catalog to its rules: every game has a player range under 30, a team rule, host controls and a scene, and every head count from 1 to 200 turns into a valid lineup. It also fails when docs/games.md is out of date.
- src/assets.test.ts checks that no page, scene or art manifest points at a file that does not exist.

## Integration

- src/room.test.ts replaces the Cloudflare runtime with a small fake and drives the real room: host key proof, joining, socket replacement, the throttled walking saves, the vote clock and alarm, a whole five-round game through socket messages, and the Worker routes.
- tests/integration/live.test.ts does the same over real sockets against wrangler dev, and also checks cache headers and that a burst of steps costs a handful of small updates.

## Behavioral

- tools/e2e-counter.ts is the original spike: twenty browser pages bump one counter.
- tools/e2e-game.ts plays Hot Takes classic and Split Decision with a host and three phones, including refreshes, a wrong host key, a rejected rejoin and theme changes.
- tools/e2e-town.ts walks the town, votes by standing in a circle, plays through to the town again, and checks that the arena runs under the game.
- tools/e2e-trivia.ts plays three Trivia questions with a host and two phones, checks the countdown, the reveal and the return to town.
- tools/e2e-estimate.ts plays three Estimate It questions with a host and two phones, checks lobby setup, numeric guesses, ranked reveal and return to town.
- tools/screens.ts screenshots every screen into artifacts/runs/<date>-status/, now including the Trivia lobby, question, answer, reveal and score screens.
- tools/a11y.ts runs axe-core against the landing page, avatar builder, host and phone entry, town, and a live Trivia lobby, question and answer screen.

## Playtest

tools/playtest.ts runs scripted players in several rooms at once (8, 30 and 60 by default): walkers, brawlers, players who drop and rejoin, idle toasts that measure the round trip, and one spammer per room. It writes artifacts/runs/DATE-playtest-SIZES.json and fails when a room loses players, shows an unexpected error, or leaves screens behind.

Do not edit public/ or src/ while a playtest runs: wrangler dev restarts on a change and drops every socket, which looks like a server fault and is not.

bun run playtest:crowd runs one room of 150 as a stress test. It passes locally after the crowd send and client throttle work (47 s, 0 drops on 2026-12-21); a slower machine can still push it over its latency gates.

## What a green run does not show

- Feel. A person still has to walk the town on a phone.
- Real networks. The playtest runs on localhost, so it measures the room's cost and not mobile latency.
- Content. No test reads the take or the question to see whether it is funny.

## Content packs

`bun run packs:check` verifies that `content/packs/*.md` matches the checked-in generated module `src/packs.generated.ts`. Run `bun run packs:build` after editing a pack.
