# TOAST: remote team games plan

Dec 19, 2026 · @Tjakoen

## Overview

TOAST is an open source party game platform for remote teams, built on BREAD and hosted on Cloudflare. Think Jackbox, but free, self-hostable, with no cap on players, and with games written for engineers.

Remote team building usually fails for boring reasons: the tools cost money per seat, cap at 8 players, or feel like a work meeting with a quiz bolted on. TOAST fixes the first two by design and the third with better games.

**Goals**

- One shared engine, many games. Each new game is a module plus content, not a new app.
- Any team size. Every game has a plan for 4 players and for 40.
- Hypermedia all the way down. The server renders HTML and pushes it, the client holds no game state.
- One-click self-hosting on the Cloudflare free plan.
- Content contributed as Markdown, so adding a trivia pack is a PR, not a code change.

**Non-goals for v1**

- Accounts, profiles or persistent identity
- Video or voice. The team is already on a call.
- Monetization of any kind

## How a session works

The host shares their screen on the call, and everyone else plays on their phone. That’s the Jackbox model, and it’s non-negotiable: the shared screen is what makes it feel like a room.

1. The host opens TOAST and creates a room. The host screen shows a 4-letter room code and a QR code.
2. Players open the site on their phone, type the code and a name, and pick an emoji.
3. The host picks a game (or a session of 3 games) and starts it.
4. Each round, the host screen shows the shared view: the prompt, the board, the reveal. Phones show the private view: your input, your vote, your secret role.
5. Scores carry across games in a session. The host screen ends on a podium.

**Two surfaces, one room**

| Surface | Who | Shows | Input |
| --- | --- | --- | --- |
| Host screen | One person, screen-shared | Prompts, boards, timers, reveals, leaderboard | Host controls only: start, skip, pause, kick |
| Player controller | Everyone, on a phone | Your own view of the current phase | Answers, votes, buzzes, drawings, code |
| Audience | Anyone past the player cap of a game | Same as a player, voting only | Votes that count toward the crowd score |

Latecomers join as audience and get promoted to players at the next game. Nobody waits outside.

**Desktop players.** Players on a laptop get a side-by-side layout: the live host screen on the left, their controls in a sidebar on the right. No squinting at a shrunken screen share, and keyboard shortcuts work (A and D to vote, Enter to submit). The sidebar is the same player view a phone gets, so games don’t build a second UI. A “Controls only” toggle collapses it back to the phone layout for people who’d rather watch the call.

## Architecture on Cloudflare with BREAD

The server renders every view as HTML and pushes it over a WebSocket. That keeps BREAD’s hypermedia model intact, just pushed instead of pulled.

*Diagram: Every view is HTML rendered inside the room Durable Object (TOAST architecture · browsers, Cloudflare, one Durable Object per room)*

The catch: BATCH runs on Bun (`Bun.serve`, `Bun.file`, `Bun.Transpiler`), and Workers can’t run Bun. The fix is to port only the composition engine. It’s about 180 lines on two `HTMLRewriter` passes, and `HTMLRewriter` is built into Workers. Templates ship as bundled strings instead of `Bun.file` reads.

| BREAD layer | Role in TOAST |
| --- | --- |
| BATCH | Pages, routing, and the composition engine, ported to run inside the Durable Object |
| GRAIN | Components for the host screen and the player controller |
| MILL | Content packs as Markdown: hot takes, trivia, boards, stack traces, prompts |
| PROOF | The project’s own plan board |
| CRUMB | A how-to-host tour for first-time hosts, and a contributor tour of the repo |
| PANTRY | Not used, since it’s being sunset |

BREAD gives way in two places. Sketchy needs a canvas script and Coding Race needs a sandbox (QuickJS or Pyodide in a Web Worker). Both stay small, isolated client scripts next to htmx.

## Shared engine

The engine is built once and every game rides on it. Most games are the same loop with different content: prompt, collect, reveal, score.

**Core loop.** Every game is a state machine of phases: `lobby → prompt → submit → vote → reveal → score`. Each phase has a timer the host can pause or skip. A game module declares its phases and the engine runs them.

**Game module interface**

- `init(room, settings)`: set up state, deal roles, load the content pack
- `onAction(player, action)`: handle a submit, vote, buzz or stroke
- `onTick(phase)`: timers and phase changes
- `render(view, state)`: return HTML for `host`, `player` or `audience`

**Engine features**

- Rooms: 4-letter codes, QR join, names and emoji, kick and ban
- Reconnect: a refresh or a dropped connection puts you back in your seat with your score. This matters more than anything else on the list.
- Host controls: start, pause, skip, extend timer, end game
- Scoring and a session leaderboard that carries across games
- Audience mode for anyone past a game’s player cap
- Team mode: split the room into teams for games that need it
- Moderation: a profanity filter on all typed text, and a host button to hide any submission
- Content packs: Markdown files loaded through MILL, validated on load

## Themes and holiday variants

Every screen reads its colors, fonts and decorations from a theme, so a team can make TOAST look like theirs and switch it up for the holidays. The host picks the theme in the lobby, and every phone follows.

**Visual direction: storybook bakery town.** As of Dec 19 the whole app aims for a cozy illustrated look, set by a reference image of Toast Town (on the design audit board). Labels and HUD sit on wooden plaques with cream serif type and gold trim. Buildings are drawn and textured, each with its own roof color. Daylight is warm: grass greens, cobblestone, honey lamplight, bunting. A ribbon banner marks the leading vote, dashed glowing circles mark vote zones, and controller-style hints (A, B, Y) sit on anything you can use. The feed stacks as plaques in the corner.

What that means for this plan: the plaque becomes TOAST’s main UI part, so the town and the game screens share one kit. Each game keeps its building’s roof color on every screen. GRAIN’s flat paper look stays for settings and the docs. The town art can’t be hand-coded SVG at this detail, so M7 needs drawn sprite art in one style, and themes repaint plaques and lighting rather than the whole map.

On phones and small screens the town camera follows you: the map zooms in with your character in the middle, a tiny overview map sits in the corner, and the controls (joystick, A, B, Y) float over the bottom. The host screen keeps the whole town in view.

**Defaults come from GRAIN.** The built-in presets are GRAIN’s own flavors, and every screen uses GRAIN’s tokens: Redaction type at the house weight of 400, warm paper and ink colors, 4px corners, hairline borders and the paper grain texture. The default is Brioche in dark mode: honey-gold suits a toast game, and dark reads best on a screen share. Sourdough (hueless) and Baguette (soft blue) are one tap away. Holiday themes sit on top of GRAIN’s tokens the same way the flavors do.

**Where TOAST bends GRAIN’s rules, on purpose:**

- **More than one hue.** GRAIN allows one accent. Games need to tell teams, answers and players apart at a glance, so TOAST adds a small game palette (honey, jam, blueberry, matcha, plum), used only on game pieces: avatars, answer tiles, teams and vote bars. All interface chrome stays one-accent GRAIN.
- **Bouncy motion.** GRAIN prefers slow fades and calls bounce off-brand. TOAST keeps bounces for reveals and joins, because that’s where the fun lives, and uses GRAIN’s calm fades everywhere else.
- **Success has a color.** GRAIN signals success with weight, not hue. The right answer in TOAST is matcha, because players need to spot it from across a screen share.

**What a theme sets**

- Colors: background, surface, text, muted text, two accents, and the text color on each accent
- Player colors, so avatars match the theme
- Fonts: one display font, one body font
- Decorations: small SVG art on the host screen (eggs, bats, snowflakes), never behind text
- Copy touches: the session subtitle and the podium title

**How it’s built.** A theme is a GRAIN token file plus an SVG decoration file, loaded through MILL like a content pack. Swapping a theme swaps CSS custom properties on the root, so no game module knows or cares which theme is on.

**Custom themes.** Every color is editable from the lobby, no code needed. The theme editor starts from any preset, then lets the host change the background, surface, text, both accents and player colors, with a live preview of the host screen. A readability check flags any pair that would blur on a screen share. Hosts save the theme for their team and can export it as a token file to contribute it upstream.

**Holiday variants**

| Variant | Look | Bundled content |
| --- | --- | --- |
| Easter | Light pastel: cream, pink, mint. Eggs in the corners | Spring hot takes, an egg hunt trivia round, Toasties preset: “Best hidden bug” |
| Halloween | Night purple with pumpkin orange. Bats and a moon | Spooky hot takes, horror stack traces, Toasties preset: “Scariest commit of the year” |
| Christmas | Pine green with red and gold. Snowflakes and ornaments | Year-end hot takes, a Category Clash board of the year’s work, Toasties presets for the year-end party |

A holiday variant is a theme plus a content pack, so it doubles as the template for company events (anniversaries, hackathons, onboarding week). TOAST suggests the matching variant when the date is close, and the host can say no.

Five room themes ship: The Oven, Valentines, Easter, Halloween and Christmas. The host changes
the theme between games, and the room sends that choice to every phone. Each season adds its own
decoration and seasonal takes. Split Decision still uses takes written by players. Appearance
(Light, Dark or System) and sound are separate, browser-local choices. In Toast Town they sit on
the Settings plaque in the HUD, which keeps plain controls off the painted map; the landing and
avatar pages also offer Appearance. Neither setting joins the room’s theme.

## Motion

Motion is what makes it feel like a game show instead of a form. Every reveal, score change and phase change gets a beat of animation, and nothing important waits on one.

| Moment | Animation |
| --- | --- |
| Player joins | Their chip pops into the lobby grid. Room code tiles drop in when the room opens |
| Vote reveal | Result bars sweep out from the middle, voter avatars rise in after |
| Split Decision tie | “DEAD EVEN” pops and pulses, the author’s points pop in last |
| Right answer | Wrong answers dim, the right one pulses twice |
| Award won | Trophy drops in, winner pops, confetti falls |
| Any tap on a phone | Buttons squish slightly, so every input feels registered |

**How it’s built.** CSS keyframes only, no animation library. The server sends each fragment with the class for its entrance, and htmx’s swap and settle classes trigger it. Timing lives in the theme, so a holiday theme can swap confetti for falling leaves or snow.

**Rules.** Reveals take 1 to 2 seconds, never longer: the host can always skip. Animations run once, not on a loop. With reduced motion turned on, every animation is off and the final state shows right away.

## Avatars

Every player gets a bread avatar the moment they join, picked at random, and can make it their own in a few taps. It replaces the initials everywhere: lobby, votes, reveals, podium.

| Part | Options |
| --- | --- |
| Bread | Toast, bun, muffin, cookie |
| Eyes | Dots, happy, shades, wink, sleepy |
| Mouth | Smile, grin, flat, surprised, tongue out |
| Hat | Headphones, beanie, party hat, hard hat, propeller cap |
| Color | 8 crust and frosting colors |
| Holiday hats | Bunny ears (Easter), witch hat (Halloween), Santa hat (Christmas), only while that theme is on |
| Earned | Crown for a Toastie winner. More to come, like a hard hat for surviving Who Broke Prod |

**How it works.** An avatar is a small SVG built from parts, and a random avatar is just a seed. The seed comes from the player’s ID, so the same person keeps the same look after a refresh. Choices are saved on the device, so there are still no accounts. Reroll gives a new random one, and Customize opens the builder.

**Contributing parts.** Each part is an SVG file in a MILL pack, same as content and themes, so a new hat is a PR with one file.

## Toast Town

The lobby is a place, not a waiting screen. Players walk their avatars around a small bakery town, every building is a game, and the group picks the next game by walking to it. Whichever building has the most people when the timer ends wins, and the host can still pick.

The town is also the BREAD stack you can walk through: the Windmill is MILL, the Oven is BATCH, the Silo is GRAIN. That makes TOAST a showcase for the design system, not just a user of it.

| Building | Game |
| --- | --- |
| The Oven | Hot Takes, Split Decision |
| The Windmill | Coding Race |
| Town Hall | Category Clash |
| The Library | Trivia, Name That Stack Trace |
| Post Office | Clue Grid |
| Icing Studio | Sketchy |
| Gossip Café | Who Said It, Two Truths and a Lie |
| Town Square | Top Answers |
| Market Scales | On the Scale, Estimate It |
| The Bandstand | The Toasties |
| The Crumb Club | Bad Answers, Commit Message Roulette |
| Cellar Door | Who Broke Prod |
| GRAIN Silo | Settings plaque: appearance and sound for this device |

**Moving: walk around as your character.** Players steer their character freely with a joystick on the phone, or WASD and the arrow keys on desktop. Every building has a dashed circle in front of it, and standing inside a circle is your vote. A “Jump to a building” button stays for anyone who’d rather not steer, and it’s also how keyboard-only and screen reader players get around.

**How walking is built.** This is the one part of TOAST that isn’t server-rendered HTML. The map is a small client script, like Sketchy’s canvas. Each phone sends its position about 10 times a second, the room’s Durable Object relays one compact frame of everyone’s position, and each screen smooths the movement between frames. The server still owns what matters: which circle you’re in, the vote count and the timer. So the circles, badges, timer and feed stay server-rendered fragments, the same as every other screen. With 16 players at 10 updates a second that’s 160 small messages a second into one room. That’s well inside what a single Durable Object is built to handle, but it’s the number to measure in the M7 spike.

**Voting.** Where you stand is your vote. The host screen shows each building’s count, and the leader glows and pulses. When the timer ends the leading building’s game starts. A tie goes to a coin flip at the fountain.

**Characters.** In town, avatars become full-body characters: the same bread body, face and hat, plus legs and arms. They walk with a leg swing and a little bob, sit on benches, ride scooters, swing and kick. The avatar part stays the single source of truth, and the character just adds a pose on top.

**Things to play with.** These are toys, not games: no score, and they never hold up the next round. A small feed on the host screen calls them out.

| Spot | What you can do |
| --- | --- |
| Benches around the square | Sit down, and others can sit next to you |
| Scooter rack | Grab a scooter and ride faster around town |
| The park | Kick a ball around, with a running score on the pitch |
| Swings | Swing, and two people can race to the highest swing |
| The pond | Feed the ducks, who follow you along the bank |
| Fountain | Toss a coin, and the fountain counts the session’s coins |
| Bandstand bell | Ring it, and everyone on the map hears it |
| Café tables | Sit for a coffee, and your character steams |

Near a toy, the phone’s action button changes to match (Kick ball, Ring bell, Sit), and on desktop it’s the E key. A small “E” hint floats over each toy on the host screen.

**Where it shows.** The full town is on the host screen. Phones get a mini-map, a joystick, an action button that changes with where you stand (ring the bell at the Bandstand, toss a coin at the fountain), and the emote buttons. Desktop players get the full map with the controls beside it.

**Themes.** The map reads the same tokens as everything else, so holiday themes reach the town: snow on the roofs in December, pumpkins by the cellar in October.

**Open questions**

- [ ] Should players bump into each other and the buildings, or pass through? Passing through is simpler and avoids crowds blocking a door.
- [ ] Should the BREAD names show on the map, or stay an easter egg in the building descriptions?
- [ ] Does the town need a minimum time in the lobby, so latecomers get a chance to vote?

## Games catalog and build order

Sixteen games, ordered so each one adds at most one new engine piece. The first eight share two loops, so they get cheap fast.

| # | Game | What it is | New engine piece | At 30+ players |
| --- | --- | --- | --- | --- |
| 1 | Hot Takes | Vote agree or disagree on a spicy statement. Points for reading the room, bonus for the brave minority | The core loop itself | Everyone votes |
| 2 | Trivia | Multiple choice, speed bonus | Right and wrong answers, timing | Everyone answers |
| 3 | Estimate It | Number questions, closest guess wins (“How many lines of code is Linux?”) | Numeric answers, distance scoring | Everyone answers |
| 4 | Category Clash | A Jeopardy-style board: categories, point values, wagers, final round | Board view, wagers, buzzer | Team mode, or everyone-answers mode |
| 5 | Name That Stack Trace | Guess the language or framework from an error | Nothing new, a content pack | Everyone answers |
| 6 | Bad Answers | Fill in a prompt, two answers go head to head, the room votes | Text submissions, matchups | Pairs per round, everyone votes |
| 7 | Commit Message Roulette | Write the commit message for a ridiculous diff | Code blocks in prompts | Same as Bad Answers |
| 8 | Who Said It | Submit a fact about yourself before the session, the room guesses who | Pre-session submissions | A sample of facts per round |
| 9 | Two Truths and a Lie | One player’s three statements, the room finds the lie | Spotlight turns | Spotlight a few players per game |
| 10 | Top Answers | Survey the team first, then guess the most common answers | Survey phase, answer clustering | Team mode |
| 11 | On the Scale | One clue-giver sees a hidden spot on a scale (“underrated to overrated”), the room guesses where it lands | Slider input, private clue view | Everyone guesses |
| 12 | Clue Grid | Two teams, a grid of words, one clue-giver each | Team-private views | Two big teams |
| 13 | Sketchy | One person draws, everyone guesses the word | Canvas script, stroke streaming | Rotating drawers, cap rounds |
| 14 | Coding Race | Solve a small problem, tests run in the browser | Sandbox script | Everyone races |
| 15 | Who Broke Prod | Hidden saboteurs among the crew, night and day phases, discussion on the call | Hidden roles, per-player secrets | Scale saboteur count with players |
| 16 | The Toasties | Everyone invents awards (“Most likely to fix prod at 2am”), then the room votes a teammate for each. Winners get a trophy on the host screen | Award creation, players as the answers | Cap awards per player, host picks the shortlist |

**On Hot Takes modes.** Hot Takes has two modes that share one engine.

- **Classic:** takes come from a content pack. Voters score for reading the room, with a bonus for the brave minority.
- **Split Decision:** players write the takes, and the author scores more the closer the vote lands to a tie. Author points = 300 × (1 − |agree − disagree| ÷ votes), so 50/50 scores 300, 60/40 scores 240 and a unanimous vote scores 0. Authors don’t vote on their own take. Voters still score as in Classic, so everyone has something to play for every round.

Split Decision rewards knowing your team. Too spicy and the room turns on you, too safe and everyone nods along.

**On Category Clash buzzers.** On a remote call, ping decides who buzzes first. The default mode skips the buzzer: everyone types an answer and the fastest correct one scores most. Classic mode collects every buzz in the first 300ms and picks one at random from that group.

**On names.** No borrowed trademarks or characters in the repo. Who Broke Prod has its own theme, and Category Clash is not called Jeopardy anywhere.

**On The Toasties.** This is the session closer, and it’s the one game where the content is the team itself.

1. **Create:** each player writes up to 2 award titles on their phone. Nobody sees who wrote what.
2. **Shortlist:** the host screen shows every award. The host hides duplicates or anything mean and keeps up to 8.
3. **Vote:** one award at a time. Phones list every teammate except yourself, and you tap one.
4. **Reveal:** winner, vote count and runner-up on the host screen. A tie means a shared award.
5. **Podium:** the session ends on everyone’s trophies, each with a card players can save.

Kind mode is on by default: the prompt nudges people toward awards they’d be happy to win. Hosts can turn it off for teams that roast each other.

## Milestones

Each milestone ends with the team actually playing it. Realtime bugs only show up when 15 people join at once, so the real test is a Friday session, not a unit test.

1. **M0: Spike.** Port the BATCH composition engine to Workers. One Durable Object room, htmx `ws` connected, a counter that 20 phones can bump. *Gate: fragments render in a DO and swap on every phone.*
2. **M1: Engine + Hot Takes.** Lobby, join, reconnect, host controls, scoring, the phase machine. *Gate: one full session with the team, nobody stuck after a refresh.*
3. **M2: Answer games.** Trivia, Estimate It, Category Clash, Name That Stack Trace. The MILL content pack format lands here. *Gate: someone outside the core writes a pack from the docs alone.*
4. **M3: Submission games.** Bad Answers, Commit Message Roulette, Who Said It, Two Truths and a Lie, The Toasties, plus moderation. *Gate: a 30-person session plays Bad Answers without the vote dragging.*
5. **M4: Team games.** Top Answers, On the Scale, Clue Grid, plus team mode. *Gate: team-private views never leak to the other team.*
6. **M5: Script games.** Sketchy and Coding Race, the two places client scripts are allowed. *Gate: drawing feels live on a phone on mobile data.*
7. **M6: Who Broke Prod.** Hidden roles and night and day phases. *Gate: a full game where nobody can find a role by inspecting the page.*
8. **M7: Toast Town.** The walkable lobby, voting by standing, emotes, the mini-map. *Gate: a 16-person session picks a game by walking, and nobody needs it explained.*
9. **M8: Public release.** Session mode (3 games back to back), sound, polish, the Deploy to Cloudflare button, contributor docs. *Gate: a stranger self-hosts it in under 10 minutes.*

## Open source plan

TOAST is MIT licensed and built to be forked. A team should go from repo to game night without asking anyone for anything.

- **License:** MIT
- **Self-hosting:** a Deploy to Cloudflare button, sized for the free plan. No database setup, no secrets to configure for a basic install.
- **Privacy:** no accounts, no telemetry, no analytics by default. Rooms and their text disappear when the room closes.
- **Two ways to contribute:** content packs (Markdown, no code) and game modules (code, against the module interface). Each gets its own guide.
- **Content pack format:** one Markdown file per pack, front matter for game type, title and language, then one item per list entry. Category Clash boards use one heading per category.
- **Contributor onboarding:** a CRUMB tour of the repo, from room lifecycle to writing a first game module
- **Plan in the open:** this plan lives on the repo’s PROOF board as Markdown, so contributors see what’s next
- **Upstream:** the Workers port of the BATCH composition engine goes back into BREAD as its own PR

**The repo.** github.com/tjakoen/toast holds the code, this plan as docs/overview.md, one plan file per milestone for PANTRY, the design folder (architecture, flows, decisions, requirements), every mockup, the art prompts, the source sheets and the cut sprites. The room rules, the Worker and the Durable Object are written and tested (21 tests), and a live run had two phones voting by walking.

**The art pipeline.** Art is generated from one prompt template (TOAST art prompts), checked with tools/art/asset-check.py, cut with tools/art/cut-sheet.py and placed by tools/town/gen.py. The town preloads every sprite behind a short loading screen, so nothing pops in. The windmill spins as soon as a split body and sails asset exists.

## Risks and open questions

| Risk | Why it matters | Mitigation |
| --- | --- | --- |
| The BATCH port is bigger than it looks | Templates are read with `Bun.file` and the module server uses `Bun.Transpiler`. Workers have neither | Port only the composition engine, ship templates as bundled strings. Spike it first in M0 |
| Latency on buzzer games | Players on bad wifi always lose a race | Everyone-answers mode by default, random pick inside a 300ms window in classic mode |
| Free plan limits on a big session | Durable Object requests and duration count against the plan | Use WebSocket Hibernation, batch fragment pushes, measure during the M1 session |
| Fragment size on phones | Re-rendering a whole view on every change is heavy on mobile data | Small out-of-band swaps by id, never a full view, except on reconnect |
| Strangers typing into self-hosted rooms | Open source means you don’t control who runs it | Profanity filter on by default, host hide button, no text kept after the room closes |
| Cheating in Coding Race | The sandbox runs on the client | It’s team building. Accept it, and let the host see each solution on reveal |

**Open questions**

- [ ] Does the htmx `ws` extension cover everything, or does Sketchy need its own socket for strokes?
- [ ] Does the client need `Bun.Transpiler` at all, or are client scripts plain JS?
- [ ] Is a session leaderboard enough, or do teams want all-time stats (that means D1 and some identity)?
- [ ] Which Category Clash mode ships as the default?
