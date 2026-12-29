# Game audit of TOAST, gamedev skill

2026-12-29. Audit only: no source, test, art or doc was changed. Method: the gamedev skill from
github.com/Serion89/gamedev at commit 659f968, used as a checklist (see it, name the fault, rank by
effect). None of its scripts ran and nothing was installed from it. Built from d65f8e5.

Frame limit used: the skill's default, 60 frames a second (16.7 ms), on this Mac (Apple M2). The
machine was badly overloaded during the whole run (load average 120 to 325), so no timing here
proves anything about that limit.

## How to read this

Ranked by what a player loses. **Seen** means observed in the running app (headless Chromium
screenshots or a scripted run). **Source** means read from the code and not reproduced. Size: S is
under half a day, M one to three days, L more. **Plan** says whether an existing plan covers it.

## Top five

1. A team that comes back gets the same questions and takes (F1).
2. The winner line at the end of a game names the session leader, not that game's winner (F2).
3. Hot Takes pays more for the minority vote than the honest majority one, so the best play is to
   vote against the room you expect (F3).
4. The town shows twelve games and lets you vote for four: playable and planned circles look the
   same (F4).
5. The Category Clash board and results are unreadable on a shared screen (F5).

## Findings

| # | Finding | Evidence | Size | Plan |
|---|---|---|---|---|
| F1 | Questions repeat across sessions | Source | S | no |
| F2 | Winner line uses session totals | Seen | S | no |
| F3 | Hot Takes scoring rewards dishonest votes | Source, scores seen | S | no |
| F4 | Planned games look votable | Seen | S | partly (M3 to M6 add the games) |
| F5 | Category Clash text too small on the host screen | Seen | M | M9 (rooms), not this |
| F6 | Reveals, winners and the host screen are silent | Source | M | M8 lists sound |
| F7 | No moment at the reveal, the score or the end of a night | Seen and source | M | M8 lists polish |
| F8 | Answers cluster on A and B | Source, counted | S | no |
| F9 | Speed decides Category Clash, nothing else rewards skill or pace | Source | M | no |
| F10 | Town is small and crowded on the shared screen | Seen | M | M7 gate |
| F11 | Host overlays collide (portrait tablet, error toast over the clock) | Seen | S | no |
| F12 | The arena competes with the question and has no stake | Seen and source | M | M9 |
| F13 | Frame cost of the town is mostly style recalculation | Measured under load | M | no |
| F14 | Dead air between answers and the reveal | Source, setting seen | S | no |

### F1. The same content every time

**Observed (source).** Hot Takes picks take number (round - 1), with no offset for the game or the
room (src/modules/hot-takes.ts, classicTake). Every classic Hot Takes game, including a second one
in the same room, opens with "Code review comments should be anonymous" and runs takes 1 to 5.
Trivia, Estimate It and Stack Trace offset by the game number, but a new room starts again at game 1,
so every new session opens with the same questions. Category Clash has no offset at all: clues run
in value order, so the default six are always all the 100s and the same two 200s.
**Effect.** The second team night is a rerun. Whoever played last week knows the answers, and the
Hot Takes rematch is the same argument.
**Improve.** Shuffle each deck with a seed stored in the room when the room is made, and walk that
order across games. Keep it in the pure rules so tests can fix the seed. Then grow the decks: 12
takes, 15 trivia questions and 12 clash clues are one evening.
**Where.** src/modules/*.ts, content/packs/.

### F2. The wrong winner

**Observed (seen).** After a three-clue Category Clash in a room that had already played three
games, the board said "Ana wins with 1240!". That 1240 is the session total; Ana had most of it
before the game began. winnerLine in src/views/shared.ts reads cumulative scores, while
finishToTown in src/helpers.ts records the real winner of the game from the difference.
**Effect.** The one line that should pay off a game is wrong, and the night's log disagrees with it.
A latecomer can win every round and never be named.
**Improve.** Compute the line from score minus sessionStartScores, and label the list under it as
tonight's totals. Show this game's points beside each total.
**Where.** src/views/shared.ts, each view's last score screen.

### F3. Hot Takes is a voting game where lying pays

**Observed (source, payouts seen on screen).** Majority 100, minority 150, tie 100, and no points
lost ever (scoreHotTakes). The phone says so: "stand in the brave minority for +150".
**Effect.** A player who wants to win votes against what they expect, so the reveal stops meaning
what the team thinks. Everyone also scores every round, so the board mostly counts attendance.
**Improve.** Pick one intent. Either pay for reading the room (a separate "what will most say?"
pick, scored on accuracy, with the honest vote worth nothing) or keep votes scoreless and score only
Split Decision. The first is the stronger game: it adds a second decision per round.
**Where.** src/modules/hot-takes.ts, src/views/hot-takes.ts.

### F4. Eight of twelve circles lead nowhere

**Observed (seen).** The town labels twelve games in the same plaque style (Who Said It, On the
Scale, Clue Grid, Sketchy, Top Answers, Bad Answers, Who Broke Prod, The Toasties and the four that
work). Only playable circles count a vote (public/town/town-people.js, syncRings). The host text
names buildings ("The Oven, The Town Hall, The Library or The Windmill") while the labels name games,
so the two cannot be matched. Name That Stack Trace has no circle: it can only be started by the
host's button.
**Effect.** A new player walks to "Sketchy", stands there, and nothing happens. The M7 gate says
nobody should need it explained.
**Improve.** Mark unbuilt buildings as closed: no label or a greyed "opening soon" one, no ring.
Put the game names in the host sentence. Decide how Stack Trace is voted (the Library could offer
both).
**Where.** tools/town/gen.py, src/town-map.json, public/town/town-people.js.

### F5. The Category Clash board cannot be read on a call

**Observed (seen, 1440 by 810).** At the reveal, the 4 by 3 grid, the clue, the answer, four result
rows and the button are all shrunk to fit the chalkboard; result rows and cell values are a few
pixels tall. Through a video call's compression they are illegible.
**Effect.** The payoff screen of the most competitive game is one nobody can read.
**Improve.** Show the grid only when picking or between clues. During the clue and the reveal, give
the clue and the results the whole board. Set a floor under the fitted text size.
**Where.** src/views/category-clash.ts, the board fitting in public/town/arena-room.js.

Related, seen but probably an effect of the overload: the lobby, question and answering screens of
Category Clash rendered as plain paper pages with no Town Hall room, on host and phone, and the
setup labels on that host lobby were pale on pale and unreadable. The reveal and score screens had
the room. See "Check on a quiet machine" below.

### F6. A game show with no sound at its moments

**Observed (source).** public/town/sfx.js synthesises each sound with oscillators and noise. The
sounds that fire are walking, emotes, arena actions, the vote counter and a last-five-seconds tick
on phones only. The "go" and "win" effects are defined and never played. Nothing plays for a
reveal, a right answer, a score change or a winner, and there is no music or room tone.
**Not heard.** This audit cannot listen; loudness, quality and phone speaker behaviour are unjudged.
**Effect.** The host screen, which is what the call shares, is silent at every payoff.
**Improve.** Cue the host screen first: question up, answers locked, reveal, winner, and a tick for
the last five seconds. The skill argues for recorded CC0 sounds over synthesised ones; that is a
taste call against the zero-asset choice in sfx.js, and the cues matter more than their source. Note
that a shared tab needs "share sound" switched on, so say that on the host screen.
**Where.** public/town/sfx.js, public/host.html, public/town/swap.js.

### F7. Reveals arrive flat

**Observed (seen in stills; motion not judged).** A reveal swaps in bars or a highlighted answer and
a line of small text; the points are a run of names ("Ana +100 · Ben +100 · Cy +150"). Scores are a
static list. docs/overview.md promises bars sweeping out, voters rising in, a trophy and confetti.
The session panel has medals, but no end-of-night ceremony was reached.
**Effect.** Nothing to react to on the call, which is where the fun of this format lives.
**Improve.** In order: a one or two second build for the reveal (hold, then answer), score rows that
move to their new place with the points gained, and a podium with the winners' toasts for a game
winner and for the night. The toast rig already has clips to reuse.
**Where.** src/views/, public/styles/room.css.

### F8. Guess A

**Observed (counted from content/packs).** Options are not shuffled. Correct positions A to D:
trivia team classics 8, 3, 3, 1; trivia spicy 1, 6, 5, 0; stack trace 3 to 7 per letter.
**Effect.** Always picking A beats the odds in the default trivia deck, and D is never right in the
spicy one.
**Improve.** Shuffle options with the same room seed as F1.
**Where.** src/modules/trivia.ts, src/modules/stack-trace.ts.

### F9. Scores do not add up to a night

**Observed (source).** Trivia and Stack Trace pay a flat 100. Estimate It pays 100, 70, 40 and 10
for any guess at all. Category Clash pays up to 300 and a final wager of up to the whole score, and
gives full value to whoever typed first, on a phone keyboard.
**Effect.** One Category Clash outweighs several other games; typing speed and device decide it; in
flat-100 games most of a team ties.
**Improve.** Give each game the same top value per round, add a small speed bonus to the choice
games if pace is wanted, and give the speed bonus in Clash to every correct answer inside a window
instead of one winner.
**Where.** src/modules/.

### F10. The town on the shared screen

**Observed (seen).** With three players on a 1440 wide host screen, each toast is a few dozen pixels
in a scene with twelve labelled buildings, props and seasonal weather; in the Christmas scene the
toasts nearly disappear into the snow and hats. Labels sit between buildings and some are cut by
them ("Sketchy", "Top Answers"; the visual-polish report of today already notes two).
**Effect.** "Where am I?" on the call, and the vote reads as scenery.
**Improve.** Let the host camera close in on the group (its zoom is capped at 1.1 times the fitted
zoom in public/town/town-view.js), give toasts an outline or name at host size, quiet the props near
the circles, and draw labels above buildings. Closing unbuilt ones (F4) removes eight of the twelve.
**Where.** public/town/town-view.js, tools/town/gen.py.

### F11. Overlaps

**Observed (seen).** At 768 by 1024 the room code card sits on top of the town's centre plaque and
vote clock. On a host Hot Takes score screen a red "That move was for an earlier phase" message
overlapped the auto-advance badge and stayed across two shots; what triggered it in the scripted run
was not established.
**Effect.** The host cannot read the time or the error, in front of the team.
**Improve.** Give the error message its own slot with a timeout; stack the code card and HUD on
portrait.
**Where.** public/styles/host-page.css, public/host.html.

### F12. The arena is a toy beside the game

**Observed (seen and source).** Every game screen has run, jump, punch, items and stations under the
question; it never touches the score (src/arena.ts). On phones six buttons hold the bottom of the
screen through every phase. The key help on the host screen is tiny.
**Effect.** A good waiting toy, but it pulls eyes off the question and gives a player no reason to
care after a minute.
**Improve.** Keep it, quieter: dim or shrink the pad while a phone still owes an answer, and give it
one small shared goal between rounds (everyone rings the bell). Try it with the team first; that is
the M9 gate and the judgement is theirs.
**Where.** public/town/arena.js, src/arena.ts.

### F13. Town frame cost

**Observed (measured, heavily loaded machine, so only the shape counts).**

```
GL renderer: ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)
host town, 1 player: 155 frames, median 33.3 ms, p95 83.3, p99 166.6 | per frame main-thread task 28.3 ms (script 0.4, style 9.5, layout 0.7) | DOM nodes 2709
phone town, 1 player, idle: 193 frames, median 33.3 ms, p95 50.1, p99 67.4 | per frame main-thread task 24.2 ms (script 0.4, style 10.9, layout 0.7) | DOM nodes 2740
phone town, walking: 122 frames, median 33.3 ms, p95 50.4, p99 66.7 | per frame main-thread task 37.5 ms (script 0.6, style 16.7, layout 1.1) | DOM nodes 2740
load averages during the runs: 120 to 325 (uptime)
The 16-player part did not run: a joining page timed out after 120 s.
```

The median frame was 33 ms even with one player, and most of the main-thread time was style
recalculation, not script. The page holds about 2,700 DOM nodes with looping CSS animations.
**Effect.** If it holds on a quiet machine, the town misses 60 frames a second on an M2, and a mid
range phone would do worse and run warm.
**Improve.** Measure first on a quiet machine and a real phone. Then pause ambient animations outside
the camera view, animate only transform and opacity, and add contain to the sprite wrappers.
**Where.** tools/town/gen.py, public/town/.

### F14. The room waits on the clock

**Observed (source, default seen in the lobby).** Phases run 60, 90, 30 and 60 seconds
(PHASE_SECONDS in src/helpers.ts) and "Reveal when all voted" is off by default.
**Effect.** When everyone has answered in ten seconds, the call waits up to 80 more unless the host
clicks.
**Improve.** Turn that setting on by default and shorten the answer clock for the choice games.
**Where.** src/helpers.ts, src/room-state.ts.

## What works and should stay

One art style across town, rooms, avatars and seasons; large readable questions and answer buttons
in the three original rooms; a floating stick and 100 pixel A button on phones (measured: A 100x100,
B and Y 64x64, close button 34x34, which is the one small target); tap the ground to walk; "You"
ring and name on your own toast; estimate reveals that list every guess.

## Check on a quiet machine

- The Category Clash paper fallback in F5. In a fresh room on a dedicated port the Town Hall loaded and the lobby rendered correctly
  (room.json answered 200, arena present after 2 s). The paper pages appeared only in the scripted
  tour, in a room that had already played three games, so switching rooms under load is the suspect.
- F13 frame times, plus a real phone after ten minutes for heat.
- The stale-move message in F11.

## What was not observed

- Sound: nothing was heard.
- Feel: input delay, jump arc, punch impact and animation timing were not judged from stills.
- Real devices, real network, a video call's compression, iOS Safari, Android Chrome.
- A live session with people, so no claim about fun, pacing or onboarding is more than a prediction.
  The M1, M7 and M9 gates and m10 step 5 cover that session.
- Split Decision, a vote-driven game start and a room of more than 16 in the browser.

## What in the skill did not transfer

Lighting, baking, materials, global illumination, LODs, draw calls and triangle budgets, GPU
upscalers and quality presets, weapons and first-person animation, inverse kinematics, terrain,
FMOD-class audio tooling, and the Unity and Godot capture scripts. TOAST is painted sprites in a CSS
3D scene, so only the composition, readability, animation-principle, game-design, sound-mix and
measure-before-optimising parts apply.

## Gate output

The browser scripts timed out under the overload; no failing assertion about the game was printed,
and the timeouts were not traced further. One caveat on the passing town run: the other audit session
also had a server on port 8873 at some point, so which server it drove is not certain. trivia,
estimate, answer-games, a11y and playtest were not run.

```
$ bun run check
$ tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.test.json && tsc --noEmit -p tsconfig.integration.json
exit 0

$ bun run test
 417 pass
 0 fail
 2501389 expect() calls
Ran 417 tests across 16 files. [5.93s]
exit 0

$ PORT=8871 bun run screens        (69 shots, through every game, then failed in a later round)
TimeoutError: click: Timeout 30000ms exceeded.   (waiting after "Show scores")
exit 1

$ PORT=8873 bun run e2e:town
E2E town passed: room GVVS
exit 0

$ PORT=8874 bun run e2e:game       (19 checks passed, then)
TimeoutError: waitForFunction: Timeout 60000ms exceeded.
exit 1

$ PORT=8891 bun run e2e:game       (rerun, 16 checks passed, then)
TimeoutError: goto: Timeout 30000ms exceeded.
exit 1

$ PORT=8892 bun run e2e:town       (rerun, 2 checks passed, then)
TimeoutError: waitForFunction: Timeout 30000ms exceeded.
exit 1
```
