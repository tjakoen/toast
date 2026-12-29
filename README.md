# 🍞 TOAST

[![Made with Claude · Codex · DeepSeek](https://img.shields.io/badge/Made_with-Claude_·_Codex_·_DeepSeek-D97757)](https://portfolio.tjakoen.com/notes/ten-times-zero)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-F38020?logo=cloudflare&logoColor=white)](https://developers.cloudflare.com/workers/)
[![Bun](https://img.shields.io/badge/Bun-000?logo=bun&logoColor=white)](https://bun.sh)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![No build step](https://img.shields.io/badge/build_step-none-2ea44f)](#how-it-works)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

Free, open source party games for remote teams. The host shares one screen on the call, everyone
else plays on their phone, and there is no cap on players.

While you wait between games, everyone walks around Toast Town, a painted bakery town where every
building is a game. Walk into a building's glowing circle to vote for it. The biggest crowd picks
what's next.

<img src="assets/art/screens/town-host.jpg" alt="Toast Town on the host screen: a painted bakery town with bread characters gathering in glowing circles" width="720"> <img src="assets/art/screens/town-phone.jpg" alt="Toast Town on a phone, zoomed in on your character by the fountain" width="166">

## Status

Five games are playable end to end in one room: **Hot Takes** (including Split Decision),
**Category Clash**, **Trivia**, **Estimate It** and **Name That Stack Trace**, each in a painted
room. Between games, Toast Town has five seasonal looks, eleven toast bases and eight pickable
hats, and all five games run locally with the host screen and phones passing the browser e2e
suites. The remaining eleven games show on the town map as "soon" buildings and are not playable yet. Those and release work are tracked in [PLAN.md](PLAN.md) and the
plans folder.

## The games

Sixteen, written for engineers: Hot Takes (with Split Decision), Bad Answers, Trivia, Category
Clash, Estimate It, Name That Stack Trace, Commit Message Roulette, Who Said It, Two Truths and a
Lie, Top Answers, On the Scale, Clue Grid, Sketchy, Coding Race, Who Broke Prod and The Toasties.
What each one is and how it scores lives in [docs/overview.md](docs/overview.md).

## How it works

Cloudflare Workers serves the pages and a Durable Object runs each room. The room renders HTML and
pushes it to every phone over a WebSocket, so the browser never holds game state and a refresh is
just a fresh render. It's built on BREAD, my own no-build hypermedia stack, and dressed in GRAIN,
my design system, with a storybook flavor on top.

The town is painted sprites standing on a ground plane tilted with CSS 3D. The host sees the whole
town. On a phone the camera follows your toast.

## Run it

```sh
bun install
bun run dev      # wrangler dev, then open http://localhost:8787
bun run check    # typecheck
bun run test     # unit tests
bun run pantry   # the plan board and docs on http://localhost:4400
```

Deploy with bun run deploy once wrangler is logged in to your Cloudflare account.

## The art

The town art is AI-generated from one published prompt, then cut into sprites by a script. The
prompt, the source sheets and the tools that cut and check them are all in this repo, so anyone
can extend the town in the same style. See [docs/art-prompts.md](docs/art-prompts.md).

## Contributing

Read [CLAUDE.md](CLAUDE.md) first, human or AI. Plans live in the plans folder and the design in
the design folder; PANTRY renders both.

---

🤖 **Built with Claude, Codex and DeepSeek. I don't prompt and pray, I prompt and prove.** Every
change here was made with AI on purpose, and every commit carries my name.
[How I actually work with AI](https://portfolio.tjakoen.com/notes/ten-times-zero).
