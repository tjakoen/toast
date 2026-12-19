---
id: 0010
status: proposed
---
# Games play inside the town, not over it

## Context
Today a picked game takes over the screen with a panel, and the arena sits under it as a strip. It works, but it reads as software laid on top of a place. The owner wants the town to stay a place: picking a game should walk the room into a building, the rules should live on an object that belongs in that room (a chalkboard, an open book, a ledger), and the toasts should stay playable the whole time, in a way that suits each game. Everything has to share one art style and one set of in-world logic, and it has to stay fast with a crowd.

## Decision
A game has three beats, and each one happens in the building that matches the game.

1. Walking in. The vote result moves the camera to the winning building and the room's toasts walk through its door. There is no screen change, only a camera move and a fade at the threshold.
2. The waiting room. Inside, the toasts are still walkable and the building has its own small things to do while people arrive and the host sets up (the bakery counter, the library ladders, the cellar barrels). The host's setup controls live on an object in the room, such as the chalkboard behind the counter, not in a tray.
3. The game itself. The question, the take or the board is chalked or printed on that object, in the room's own lettering. Phones carry only what a phone must carry privately (a vote, an answer, a secret role). While players wait for others, their toasts do what the room suits: shove and grab items in the bakery, climb ladders in the library, pass parcels between two counters in the post office.

Every game declares its room in the catalog (src/games.ts, the scene entry): the interior, the board, what waiting looks like and what play looks like. A game cannot ship without all four.

## Consequences
The arena stops being one strip for every game and becomes the Hot Takes bakery floor, the first of many rooms. Each building needs an interior scene in the same painted style, so art is the long pole, and the art tooling gets an interior kind. The host's tray shrinks to what has no place in the world, such as the room code. Per-game rooms mean per-game movement rules, so the room-state rules for movement take a room as an argument. Performance stays the constraint: interiors are cached scenes like the town, the data fragment stays small, and a crowd past 30 is shown as a crowd (a few drawn toasts and a count), not 150 sprites.

## Open questions
How many toasts to draw in a room before it turns into a crowd. Whether the phone keeps its own small view of the room or only a controller. Whether the chalkboard text is real DOM over the art or drawn into it.
