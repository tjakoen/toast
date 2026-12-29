---
id: m11-game-audit-fixes
status: doing
track: games
depends: []
touches:
  - src/modules/
  - src/views/
  - src/helpers.ts
  - src/room-state.ts
  - content/packs/
  - public/town/
  - public/styles/
  - public/play.html
  - public/host.html
  - tools/town/gen.py
owner: ai
---

# Make a second game night worth it

Two game audits ran on 2026-12-29, one with each of two outside skills:
[game-superpowers](https://github.com/mike007jd/game-superpowers) (commit a1796f6) and
[gamedev](https://github.com/Serion89/gamedev) (commit 659f968). Both audited d65f8e5. Their reports are
artifacts/runs/2026-12-29-audit-game-superpowers.md on branch claude/audit-game-superpowers-d735d5
(commit 15e1b8c) and artifacts/runs/2026-12-29-audit-gamedev.md on branch claude/audit-gamedev-562199
(commit c2895fd).

They agree on the shape of the problem. The rules run and the look holds together, but the parts a team
remembers are wrong or flat: the same questions come back, the winner line can name the wrong person,
scoring does not reward playing well, and most of the town's buildings lead nowhere.

## Findings, merged

SP is the game-superpowers report and GD is the gamedev report, with each report's own numbering.

| # | Finding | Found by | How it was established | Size |
|---|---|---|---|---|
| A | Questions repeat across games and sessions | SP1, GD F1 | Reproduced by script: Hot Takes 5 of 5 repeated | M |
| B | The winner line names the session leader, and a tie gets gold, silver and bronze | SP3, GD F2 | Seen in play and by script | S |
| C | Planned games look votable, and a room that votes for one gets Hot Takes | SP4, GD F4 | Seen, and six votes for Sketchy reproduced | S |
| D | Every round waits on the host or a long clock | SP5, GD F14 | Source | S |
| E | Answers sit mostly on A and B | GD F8 | Counted in the packs | S |
| F | Scoring does not reward playing well: Hot Takes pays the minority more, Clash pays typing speed | SP2, GD F3 and F9 | Source, scores seen | M |
| G | The final wager is not a gamble | SP6 | Source, screen seen | S |
| H | Reveals and winners are silent and flat | SP7, GD F6 and F7 | Source and stills, nothing heard | M |
| I | The town is hard to read on a shared screen | SP8, GD F10 | Seen | M |
| J | The Category Clash board cannot be read on a call | GD F5 | Seen at 1440 by 810 | M |
| K | The arena pad competes with the question on phones | SP9, GD F12 | Seen | M |
| L | Overlays collide and small text is cut or faint | SP10, GD F11 | Seen | S |
| M | The town may miss 60 frames a second | GD F13 | Measured on an overloaded Mac, so unproven | M |

The questions-repeat, winner-line, minority-pays, planned-circle and wager claims were checked again
against main at 04c16af while writing this plan.

## Steps, in order

Small fixes to things players see as broken come first. The two scoring steps wait on a decision.

1. **Name the right winner (B) (done 2026-12-29, not yet seen in a browser).** The end of a game names that game's winner from the score it added,
   then shows tonight's totals. Tied players share a medal and the sentence says it is a tie. Done when
   tests cover a carried-over score and a three-way tie.
2. **Close the unbuilt buildings (C) (done 2026-12-29).** Planned games have no vote circle and a greyed
   label, and the host sentence names games. Name That Stack Trace has its own circle. It stands in the
   meadow left of The Oven, not at the Library: every spot in front of the Library is hidden behind The
   Oven or the café on the host screen. A visible "soon" tag widened the labels into each other, so the
   grey label and the missing circle carry it, and the map panel still says Soon.
3. **Stop the repeats (A, E) (done 2026-12-29).** Each room has a seed, decks and answer options are
   shuffled from it, and what was shown carries across games (decision 0033). Every pack now holds at
   least two default games; a room that plays more sees the oldest items again.
4. **Keep the room moving (D) (done 2026-12-30).** Reveal when all voted is on by default and the answer
   clock is shorter for choice games (decision 0034).
5. **Pay for playing well (F) (done 2026-12-30).** Hot Takes pays for guessing the room, the quizzes add a
   speed bonus, Clash pays full value within ten seconds, and boards show the points gained (decision
   0035).
6. **Make the wager a gamble (G) (done 2026-12-30).** The final bet is placed before the clue shows,
   from 100 up to the score, and is lost in full on a miss (decision 0036).
7. **Give the reveal a moment (H) (done 2026-12-30).** The host screen sounds answers opening, the last
   five seconds, the reveal and the winner, holds the answer back for a short build, and slides score
   rows to their new places (public/town/reveal.js).
8. **Make the shared screen readable (I, J, L) (done 2026-12-30).** The host camera closes in between
   votes, names and vote labels read, Clash gives answering and the reveal the whole board, errors have
   their own slot and the code card is clear of the clock and the board (decision 0037).
9. **Quiet the arena while a phone owes an answer (K) (done 2026-12-30).** The pad folds away while a
   phone still has a vote, guess, answer or bet to send, and returns once it is in. Narrow screens drop
   the keyboard hint.
10. **Measure the town on a quiet machine and a real phone (M) (done 2026-12-30).** Optimise only if the
    median frame is over 16.7 ms there. The owner accepted a simulated phone in place of a real one. The
    Mac holds 16.7 ms; a phone slowed four times went from 17.2 to 16.8 ms after pausing off-screen
    scenery, and still drops some frames (p95 34 ms).

## Decisions for Tjakoen

| Question | Recommendation |
|---|---|
| Hot Takes scoring | Players also guess what most will say and are paid for the guess; the vote itself scores nothing. It keeps votes honest and adds a second choice each round |
| Quiz speed | A small bonus in Trivia and Stack Trace, and in Clash full value to every correct answer inside a short window instead of one winner |
| Final wager | Taken before the clue shows, capped at the current score, with a small floor that can be lost |
| Sounds | Keep the synthesised effects; the missing cues matter more than their source |

## Not established

Neither audit heard any sound, judged feel or motion, or used a real phone, a screen share or a mobile
network. The load average on the Mac was between 120 and 325, so several browser runs timed out, the
a11y and playtest runs never started in the game-superpowers audit, and no frame time means much. Before
building, rerun these on a quiet machine:

- e2e:game, e2e:trivia, e2e:estimate, e2e:handover, a11y and playtest.
- The integration test for a message flood: it expected close code 1008 once and got none. It guards
  the abuse caps in d65f8e5, so it matters whether that was load.
- The Category Clash screens that rendered as plain paper in a room that had played three games.

## Gate

The team plays two nights in a row and nobody says they have seen a question before.
