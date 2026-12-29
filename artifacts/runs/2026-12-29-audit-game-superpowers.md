---
date: 2026-12-29
plan: none (audit only)
gates: partial
---

# Game audit with the game-superpowers method

Audit of TOAST as a game, on the code at d65f8e5, using the skill from github.com/mike007jd/game-superpowers
(commit a1796f6: SKILL.md and its four references). Nothing was installed from it and no source, test or
doc was changed. The method asks for the observed problem, its effect on the player and a concrete
improvement, and keeps observation apart from inference.

How each finding was established:

- **Run**: seen in a screenshot from a running server, or reproduced by a script calling the real rules.
- **Source**: read in the code, not seen in play.

Sizes: S is under a day, M is a few days, L is a week or more.

## Findings, ranked by player impact

### 1. A second game repeats the first one's questions (Run, M)

- **Observed:** two games of the same kind in one room, four players, default settings. Repeated in the second
  game: Hot Takes 5 of 5, Category Clash 6 of 6, Trivia 7 of 10, Name That Stack Trace 6 of 8, Estimate It 4 of 6.
- **Cause:** Hot Takes picks by round number only (src/modules/hot-takes.ts, classicTake), so every classic
  game starts at take 1. Category Clash does the same (clueForRound). The others move on by 2 or 3 items per
  game, fewer than a game's length. A new room starts from the same place (Source).
- **Effect:** the second game of an evening is a memory test, and next week's session opens with the same takes.
- **Improve:** keep a used-item list per room, or shuffle the deck with a seed drawn at game start and advance
  by the number of rounds played. Add more items: each Hot Takes pack has 12, which is at most two and a half
  default games.
- **Where:** src/modules/*.ts, content/packs/.
- **Plan cover:** none found.

### 2. Scores do not reward playing well (Run and Source, M)

- **Observed:** in classic Hot Takes a 3 to 1 split pays the majority 100 each and the minority 150. Every
  voter scores, whatever they pick. In the town e2e run all three players finished the game tied on 400.
- **Also (Source):** Trivia and Name That Stack Trace pay a flat 100 with no speed bonus, although
  docs/overview.md describes Trivia as "Multiple choice, speed bonus". Flat points make ties common.
- **Effect:** the choice has no consequence worth thinking about, and voting against your own opinion can pay
  more than reading the room. The scoreboard stops meaning anything after a round or two.
- **Improve:** Hot Takes: have players also predict the majority, and pay for the prediction, not for the vote.
  Quizzes: add a small speed or streak bonus. Show the points gained this round beside each total.
- **Where:** src/modules/hot-takes.ts (scoreHotTakes), trivia.ts, stack-trace.ts.
- **Plan cover:** none found.

### 3. The results name the wrong winner (Run, S)

- **Observed, tie:** the podium after that run reads "Ana takes tonight with 400!" and gives Ana gold, Ben
  silver and Cy bronze, all on 400. The games list under it correctly says all three won.
- **Observed, carried scores:** winnerLine in src/views/shared.ts reads the session total, not the game. A
  script gave P0 900 from earlier and P1 300, and the line said "P0 wins with 900!" as it would at the end of
  a game only P1 scored in.
- **Effect:** the one moment everyone watches is wrong. Two of three tied players are told they lost, and a
  game's winner is not named if someone else leads the evening.
- **Improve:** give tied scores the same medal and a tie sentence on the podium. At the end of a game name the
  winner of that game (the deltas finishToTown already computes), then show the evening's standings.
- **Where:** src/views/shared.ts (winnerLine, sessionPodium), src/helpers.ts.
- **Plan cover:** none found.

### 4. The town invites votes for games that do not exist (Run, S)

- **Observed:** the host town labels eight planned games (Clue Grid, Sketchy, Who Said It, On the Scale, Top
  Answers, Bad Answers, The Toasties, Who Broke Prod) the same way as the five playable ones. A script put all
  six players in the Sketchy circle and closed the vote: the circle counted 6, the leader over playable games
  was empty, and the room started Hot Takes.
- **Effect:** a room votes unanimously and gets something else, with no message. Most labels in the town are
  dead ends, which is what a first-time group walks into.
- **Improve:** dim planned buildings and mark them "opening soon", remove their circles, and if nobody stood
  in a playable circle, say so before starting the default.
- **Where:** src/town-map.json, tools/town/gen.py, src/room-state.ts (finishTown), town HUD.
- **Plan cover:** M3 to M6 would fill the buildings. M7's gate ("nobody needs it explained") is at risk from
  this today.

### 5. Every round waits on the host or on a long clock (Source, S)

- **Observed in source:** each round is prompt, answer, reveal, score, and each needs a host click or its
  timer: 60, 90, 30 and 60 seconds. "Reveal when all voted" is off by default (seen off in the lobby
  screenshot). In the prompt phase phones can only wait.
- **Effect:** an idle host turns a five-round game into as much as twenty minutes, and players who voted in
  five seconds watch a clock for up to 90.
- **Improve:** turn reveal-when-all-voted on by default, open answers without a separate click (or with a
  short read-aloud clock of about 10 seconds), merge reveal and scores, and shorten answer to about 30 seconds.
- **Where:** src/helpers.ts (PHASE_SECONDS), src/room-state.ts (createRoom), src/views/.
- **Plan cover:** none found.

### 6. The final wager is not a gamble (Source, screen seen, S)

- **Observed:** the phone shows the final clue, the answer box and the wager box together. In scoring, a wrong
  answer loses at most the player's current score, while a right one adds the whole wager, up to at least 500.
- **Effect:** players bet the maximum when they know the answer and the minimum when they do not. A player on 0
  risks nothing for 500, which can outweigh the whole game.
- **Improve:** take the wager before the clue is shown (category only), and cap it at the current score with a
  small floor that can also be lost.
- **Where:** src/modules/category-clash.ts, src/views/category-clash.ts.
- **Plan cover:** none found.

### 7. Reveals are quiet (Source, M)

- **Observed in source:** sounds play for walking, hopping, emotes, arena actions and the last five seconds of
  the town vote. No call was found for the go or win sounds that public/town/sfx.js defines, or for an answer
  opening, a reveal, right or wrong.
- **Effect:** the payoff of each round arrives as changed text. Nothing was listened to, so the mix and how it
  feels are unjudged.
- **Improve:** play go when answers open, distinct right and wrong cues on phones at reveal, win on the final
  score and podium, with a matching visual beat on the host screen.
- **Where:** public/town/sfx.js, public/play.html, public/host.html.
- **Plan cover:** M8 lists sound and polish.

### 8. The shared-screen town is hard to read (Run, M)

- **Observed:** at 1440 by 810 the town fills roughly the middle half of the screen with forest around it.
  Characters are a few dozen pixels wide with tiny name tags. Game labels overlap buildings and each other
  ("Trivia", "Sketchy", "Top Answers", "On the Scale" are partly hidden), and building names are unreadable.
- **Effect:** over a video call, people cannot find themselves or read where they are voting.
- **Improve:** frame the camera on the playable square, enlarge toasts and name tags, and draw labels above all
  buildings.
- **Where:** public/town/town-view.js, camera.js, tools/town/gen.py.
- **Plan cover:** partly. The 2026-12-29 visual polish report names two labels still hidden.

### 9. The in-game phone screen mixes the quiz with a brawler (Run, M)

- **Observed:** Left, Right, Jump, Punch, Use and Wave sit under every answer and wager screen. On the wager
  screen the board covers the player's own toast. A phone also shows the keyboard hint "E · ring the counter",
  cut off at the right edge. The host screen carries a full keyboard legend along the bottom.
- **Effect:** (inferred) thumbs rest on controls that compete with the question, and a phone player has no E key.
- **Improve:** collapse the arena controls while an answer is open, bring them back between rounds, and write
  phone hints for the button that is there.
- **Where:** public/town/arena.js, arena-room.js, public/styles/.
- **Plan cover:** M9 covers the rooms; it does not cover this.

### 10. Small things seen on screens (Run, S)

- The phone town title plaque reads "Toast Town ?" with a second line clipped beneath it.
- With nobody joined, the host panel repeats five "needs at least N toasts" lines and offers only disabled
  buttons.
- The lobby's "Ready" labels are very small and faint for a shared screen.

## Gate output

From this worktree. The machine's load average was between about 140 and 240 for the whole run.

~~~text
$ tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.test.json && tsc --noEmit -p tsconfig.integration.json
$ bun test src
 417 pass
 0 fail
 2501389 expect() calls
Ran 417 tests across 16 files. [5.54s]
$ proof check
18 plans, 0 problems
OK
$ bun run tools/packs.ts --check
packs ok
~~~

Integration, first run: the server did not answer in 90 s (port 8797). Rerun with TOAST_PORT=8872:

~~~text
(fail) a hostile client over real sockets > a flood of messages gets the socket closed instead of fanned out to everyone [6577.50ms]
 17 pass
 1 fail
 37 expect() calls
Ran 18 tests across 1 file. [79.14s]
~~~

The failing test expected close code 1008 and got none. Not rerun, so load is a guess and not a finding.

Browser runs:

~~~text
E2E town passed: room QMZP
E2E answer games passed: room ZBPZ
e2e:game   exit 1: TimeoutError: reload: Timeout 150000ms exceeded.
e2e:trivia exit 1: TimeoutError: waitFor: Timeout 150000ms exceeded. waiting for locator('#stage select[name="on"]')
~~~

Both failures are 150 second waits on an overloaded machine. They are not treated as product defects and
were not shown to be harmless either.

## Scripts behind findings 1 to 4

~~~text
hot-takes game1 5 game2 5 repeated in game2: 5
category-clash game1 6 game2 6 repeated in game2: 6
trivia game1 10 game2 10 repeated in game2: 7
estimate-it game1 6 game2 6 repeated in game2: 4
stack-trace game1 8 game2 8 repeated in game2: 6

circle counts [ "sketchy:6" ] playable leader null
six vote Sketchy -> room starts hot-takes
after a game where only P1 scored (+300): P0 wins with 900!
hot takes 3 v 1 points { p0: 100, p1: 100, p2: 100, p3: 150 }
~~~

## Not run

- e2e:estimate (stopped while running), e2e:handover, a11y and playtest (never started).
- bun run screens: the first attempt failed because macOS has no timeout command, and it was not retried.
- e2e:game and e2e:trivia did not finish (above), so the Split Decision screens and the Trivia and Estimate It
  screens were not looked at.

## Not observed

- Sound: nothing was heard.
- Feel and motion: animation timing, walking, the camera and latency. Screenshots show composition only.
- Real phones, a real screen share, mobile networks, and the deployed site.
- People: no playtest with humans, so understanding and enjoyment are inferred. M1, M7 and M10 step 5 already
  ask for that session, and it is the check that would confirm or sink findings 2, 5 and 9.
- One e2e screenshot of the phone join screen showed blank avatar tiles. It may be images still loading on a
  loaded machine; it was not reproduced.
