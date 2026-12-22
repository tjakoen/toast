# Content packs

Content packs are Markdown files in `content/packs/`. They are the MILL format for TOAST's question decks and takes. A pack is data: adding one needs no code change.

## Build and check

`bun run packs:build` reads every Markdown file in `content/packs/` and writes `src/packs.generated.ts`. The generated file is checked in so the Worker can bundle it. `bun run packs:check` fails when a Markdown file and the generated module are out of step; CI runs it on every push.

## Common front matter

Every pack starts with a front matter block:

```markdown
---
game: trivia
id: team-classics
title: Team classics
---
```

- `game` is one of `hot-takes`, `category-clash`, `trivia`, `estimate-it` or `stack-trace`.
- `id` is a lowercase kebab-case identifier, unique inside its game.
- `title` is the human name shown in the host lobby. The default pack for a game is `classic` for Hot Takes and `team-classics` for Category Clash, Trivia, Estimate It and Name That Stack Trace.

The pack's file name does not matter, but the convention is `<game>-<id>.md`. Every item starts with a `## id` heading whose id is unique inside the pack.

## Trivia items

A Trivia item has one question line and exactly four options, marked with Markdown checkboxes. Exactly one option is `[x]`; the rest are `[ ]`.

```markdown
## idempotent
In programming, what does "idempotent" mean?
- [x] The same result if run twice
- [ ] Faster on the second call
- [ ] Cannot fail
- [ ] Always returns null
```

## Estimate It items

An Estimate It item has one question line and one answer line beginning with `=`. The answer is a number, followed by an optional unit.

```markdown
## bones
How many bones are in the adult human body?
= 206 bones
```

The unit may be omitted for a plain count. Answers may be negative or decimal.

## Category Clash boards

A Category Clash pack is a board of categories instead of items. Every category starts with a `## Category title` heading and holds clues under `### value` headings. A clue has one question line and one answer line beginning with `=`. Alternate accepted answers follow on the same line, separated by `|`.

```markdown
## Cloud
### 100
Which AWS service stores objects in buckets?
= S3 | Amazon S3 | Simple Storage Service
```

Clue values are positive whole numbers. A board needs at least three categories, at least two clues per category and at least six clues in total. Category and clue ids are generated from the heading text and value, so clue values must be unique inside a category. A clue is compared to an answer after lowercasing, removing punctuation and leading articles, and collapsing spacing.

## Name That Stack Trace items

A Name That Stack Trace item has a prompt line, an error snippet in a fenced code block, then exactly four checkbox options with one `[x]` answer.

```markdown
## js-undefined-map
Which language raised this error?
```
TypeError: Cannot read properties of undefined (reading 'map')
    at Cart.render (cart.js:42:17)
```
- [ ] Python
- [x] JavaScript
- [ ] Java
- [ ] PHP
```

The code fence is optional, but the snippet keeps every line and its indentation, so keep the opening fence for clarity.

## Hot Takes items

A Hot Takes item has one take line, with no options.

```markdown
## classic-1
Code review comments should be anonymous.
```

## Validation

`bun run packs:build` fails loudly on a missing front matter field, an unknown game, a duplicate id, a Trivia or Stack Trace item without exactly four options or exactly one correct option, an Estimate It item without a numeric answer, a Hot Takes item with options, or a Category Clash board with too few categories, clues or an empty answer. `bun run packs:check` catches an unbuilt change before it ships.

## Where packs appear

The game modules in `src/modules/` load the generated packs by pack id. The catalog in `src/games.ts` lists the pack control, and the lobby renders a select populated from `src/packs.ts`, so the host can switch decks without touching code.

## Seasonal rooms

Hot Takes in a Christmas or Halloween room dresses the default Team classics pack in that season's takes. Picking Spicy still deals the Spicy deck, so the host's chosen pack always wins.
