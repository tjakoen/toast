# Games: who they are for and how they set up

This file is generated from [src/games.ts](../src/games.ts) by bun run games:doc. Edit the catalog, not this page; a test fails when they differ. Regenerate with bun run games:doc.

Most games are built for one table of up to 30 players. Past that, a game splits the room into teams or heats, spotlights a few players, or lets everyone answer at once. The host never has to arrange this by hand: the room turns a head count into a lineup.

| Game | Building | Status | Fewest | Best for | One table up to | Past a table |
|---|---|---|---|---|---|---|
| Hot Takes | The Oven | playable | 3 | 6 to 24 | 30 | Everyone plays at once, however many join. |
| Category Clash | Town Hall | planned | 4 | 6 to 24 | 30 | Past a full table it splits into balanced teams of about 6. |
| On the Scale | Market Scales | planned | 3 | 5 to 30 | 30 | Everyone plays at once, however many join. |
| Trivia | Library | playable | 2 | 4 to 30 | 30 | Past a full table it splits into balanced teams of about 5. |
| Clue Grid | Post Office | planned | 4 | 8 to 30 | 30 | Always two sides; a big room means two big teams. |
| Sketchy | Icing Studio | planned | 3 | 4 to 12 | 16 | Past a full table it runs in heats of up to 10, then a final. |
| Who Said It | Gossip Café | planned | 4 | 6 to 20 | 24 | Past a full table, 6 are in the spotlight each round and the rest are the audience. |
| Two Truths and a Lie | Gossip Café | planned | 4 | 6 to 16 | 20 | Past a full table, 4 are in the spotlight each round and the rest are the audience. |
| Top Answers | Bandstand | planned | 4 | 8 to 30 | 30 | Past a full table it splits into balanced teams of about 8. |
| Bad Answers | Crumb Club | planned | 3 | 6 to 20 | 24 | Past a full table it runs in heats of up to 12, then a final. |
| Who Broke Prod | Cellar Door | planned | 6 | 8 to 20 | 24 | One hidden saboteur for every 5 players. |
| Estimate It | Windmill | planned | 2 | 4 to 30 | 30 | Everyone plays at once, however many join. |
| The Toasties | Toastie Hall | planned | 4 | 8 to 30 | 30 | Everyone plays at once, however many join. |
| Name That Stack Trace | not placed yet | planned | 2 | 4 to 30 | 30 | Everyone plays at once, however many join. |
| Commit Message Roulette | not placed yet | planned | 3 | 6 to 20 | 24 | Past a full table it runs in heats of up to 12, then a final. |
| Coding Race | not placed yet | planned | 2 | 4 to 20 | 24 | Past a full table it runs in heats of up to 12, then a final. |

## Lineups by head count

What each game does at four sample crowds.

| Game | 8 players | 30 players | 60 players | 150 players |
|---|---|---|---|---|
| Hot Takes | One table of 8. | One table of 30. | Everyone answers at once, all 60 of them. | Everyone answers at once, all 150 of them. |
| Category Clash | One table of 8. | One table of 30. | 10 teams of about 6; a team answers as one. | 25 teams of about 6; a team answers as one. |
| On the Scale | One table of 8. | One table of 30. | Everyone answers at once, all 60 of them. | Everyone answers at once, all 150 of them. |
| Trivia | One table of 8. | One table of 30. | 12 teams of about 5; a team answers as one. | 30 teams of about 5; a team answers as one. |
| Clue Grid | Two teams, one clue-giver each. | Two teams, one clue-giver each. | Two big teams; each picks a clue-giver and a team captain handles the board. | Two big teams; each picks a clue-giver and a team captain handles the board. |
| Sketchy | One table of 8. | 3 heats of about 10; heat winners meet in a final while the rest watch. | 6 heats of about 10; heat winners meet in a final while the rest watch. | 15 heats of about 10; heat winners meet in a final while the rest watch. |
| Who Said It | One table of 8. | 6 in the spotlight each round, 24 in the audience. | 6 in the spotlight each round, 54 in the audience. | 6 in the spotlight each round, 144 in the audience. |
| Two Truths and a Lie | One table of 8. | 4 in the spotlight each round, 26 in the audience. | 4 in the spotlight each round, 56 in the audience. | 4 in the spotlight each round, 146 in the audience. |
| Top Answers | One table of 8. | One table of 30. | 8 teams of about 8; a team answers as one. | 19 teams of about 8; a team answers as one. |
| Bad Answers | One table of 8. | 3 heats of about 10; heat winners meet in a final while the rest watch. | 5 heats of about 12; heat winners meet in a final while the rest watch. | 13 heats of about 12; heat winners meet in a final while the rest watch. |
| Who Broke Prod | 2 hidden saboteurs among 8. | 6 hidden saboteurs among 30. | 12 hidden saboteurs among 60. | 30 hidden saboteurs among 150. |
| Estimate It | One table of 8. | One table of 30. | Everyone answers at once, all 60 of them. | Everyone answers at once, all 150 of them. |
| The Toasties | One table of 8. | One table of 30. | Everyone answers at once, all 60 of them. | Everyone answers at once, all 150 of them. |
| Name That Stack Trace | One table of 8. | One table of 30. | Everyone answers at once, all 60 of them. | Everyone answers at once, all 150 of them. |
| Commit Message Roulette | One table of 8. | 3 heats of about 10; heat winners meet in a final while the rest watch. | 5 heats of about 12; heat winners meet in a final while the rest watch. | 13 heats of about 12; heat winners meet in a final while the rest watch. |
| Coding Race | One table of 8. | 3 heats of about 10; heat winners meet in a final while the rest watch. | 5 heats of about 12; heat winners meet in a final while the rest watch. | 13 heats of about 12; heat winners meet in a final while the rest watch. |

## Host setup controls

### Hot Takes

- Mode: Classic / Split Decision
- Rounds: 3 to 12, default 5
- Content pack: Team classics / Spicy / Seasonal / Custom

### Category Clash

- Format: Everyone answers / Teams
- Wagers: on or off, default on
- Rounds: 3 to 12, default 6

### On the Scale

- Rounds: 3 to 12, default 6
- Scales: Team classics / Tech / Custom

### Trivia

- Rounds: 3 to 25, default 10
- Seconds per round: 10 to 120, default 20
- Content pack: Team classics / Spicy / Seasonal / Custom

### Clue Grid

- Grid size: 4 by 4 / 5 by 5
- Team split: Balanced / Pick teams

### Sketchy

- Rounds: 3 to 12, default 6
- Seconds per round: 10 to 120, default 60
- Drawer turns each: 1 to 3, default 1

### Who Said It

- Facts per player: 1 to 3, default 1
- Rounds: 3 to 20, default 8
- Reveal the author after each: on or off, default on

### Two Truths and a Lie

- Players in the spotlight: 2 to 8, default 4
- Seconds per round: 10 to 120, default 45

### Top Answers

- Rounds: 3 to 12, default 6
- Survey time (seconds): 20 to 120, default 45
- Content pack: Team classics / Spicy / Seasonal / Custom

### Bad Answers

- Rounds: 3 to 12, default 6
- Seconds per round: 10 to 120, default 60
- Content rating: Team safe / Spicy

### Who Broke Prod

- Saboteurs: Auto / 1 / 2 / 3
- Discussion (seconds): 60 to 300, default 120

### Estimate It

- Rounds: 3 to 20, default 8
- Seconds per round: 10 to 120, default 30
- Content pack: Team classics / Spicy / Seasonal / Custom

### The Toasties

- Awards in the show: 3 to 12, default 6
- Awards each player may write: 1 to 3, default 2
- Preset: Year end / Spooky / Custom

### Name That Stack Trace

- Rounds: 3 to 20, default 8
- Seconds per round: 10 to 120, default 25

### Commit Message Roulette

- Rounds: 3 to 12, default 6
- Seconds per round: 10 to 120, default 60
- Content rating: Team safe / Spicy

### Coding Race

- Difficulty: Warm-up / Medium / Hard
- Language: JavaScript / Python
- Seconds per round: 10 to 900, default 300

## Where it plays

A game is not a panel laid over the town. Picking it walks the room into the building, and the rules live on an object that belongs in that room.

| Game | The room | The board | While waiting | During the game |
|---|---|---|---|---|
| Hot Takes | the bakery floor, toasts queueing at the counter | a chalkboard above the oven where the take is chalked up | toasts mill about the counter and sniff the bread | toasts stand on the bakery floor, shove each other and grab peppers and butter from the shelves |
| Category Clash | the council chamber with a tall painted ledger of categories | the council ledger, one column per category | toasts take their seats on the council benches | toasts pace the chamber floor and lean over the rail |
| On the Scale | the market, a great brass balance hung from the beams | the balance itself, with a hidden weight under a cloth | toasts browse the stalls | toasts hop onto the scale pans and wobble the beam |
| Trivia | the reading room between tall shelves | a standing book with the question open on its page | toasts browse the shelves and climb the ladders | toasts sit at reading desks and swing on the ladders |
| Clue Grid | the sorting room, a wall of pigeonholes | the pigeonhole wall, one word per hole | toasts sort parcels into two crates | each team stands at its own counter and hands parcels across |
| Sketchy | the icing studio, a long piping table | a sugar-paste canvas on an easel | toasts squeeze icing onto biscuits at the table | the drawer stands at the easel while the others perch on stools and shout |
| Who Said It | the café, little tables and a menu chalkboard | the menu chalkboard, one fact per line | toasts gossip at the tables over steaming cups | toasts drift between tables and point at each other |
| Two Truths and a Lie | the café stage corner with a single stool | three little cards pinned to a string | toasts settle into armchairs | the speaker sits on the stool; the rest lean in from the armchairs |
| Top Answers | the bandstand, a ring of music stands | a big survey board with covered answer slots | toasts tune up on the stand | each team stands on its own side of the bandstand |
| Bad Answers | the club, a candle-lit back room with velvet booths | a ticket on a spike, two answers pinned head to head | toasts lounge in the booths | the two competing toasts step into the spotlight while the rest cheer from the booths |
| Who Broke Prod | the cellar, barrels and one flickering lamp | a night ledger of what broke and when | toasts huddle in the dark between barrels | night falls on the cellar; at day the toasts gather round the lamp to argue |
| Estimate It | the mill floor, sacks stacked to the rafters | a hanging scale of sacks that shows the true number | toasts count sacks and lean on the grindstone | toasts hop between sack stacks while the sails turn overhead |
| The Toasties | the grand hall, a red carpet and a golden trophy | the programme on the stage curtain | toasts straighten their hats on the carpet | the audience sits in rows while the winner walks the carpet |
| Name That Stack Trace | the back of the library, a shelf of torn-out pages | a torn page pinned to the corkboard | toasts rummage through the old pages | toasts huddle at the corkboard |
| Commit Message Roulette | the club ledger room, a roulette wheel of diffs | a roulette wheel with a ridiculous diff on each slot | toasts place pretend bets at the wheel | toasts crowd the wheel and spin it by turns |
| Coding Race | the windmill loft, a row of desks under the sails | a task scroll unrolled across the desks | toasts stretch at their desks | toasts race along a belt of sacks that fills as their tests pass |
