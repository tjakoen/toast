# Audit of visuals and gameplay, 2026-12-21

This audit is my own review of work I built, so it is not independent. The auditor agent could not be spawned because the spawn hook asks for a worktree path. A different session should still review it.

## How it was run

I played one Hot Takes game on the live code at wrangler dev, port 8797. The host ran in the browser pane at 1226 by 896. Three scripted bot phones joined, wrote and voted. One real phone view ran in the pane at 375 by 812. I saw the town, the lobby, the take, voting, the result, and the phone's result screen. I did not see the scores screen, rounds two to five, the other game (Split Decision), the Christmas and Halloween themes on this build, or a real phone. The machine was loaded (load average 160 to 350), so I could not run the screen tour, the two e2e runs or the benchmark.

## Findings, worst first

1. **The phone board's text overflows the slate.** On the result screen at 375 wide the kicker "Hot Takes, Round 1 of 5" sits on the wooden frame, and the headline "1 Agree, 2 Disagree" runs across the iron corners. The fit step does not shrink phone text enough. This is the first screen a player sees each round, so it is the most visible defect. Fix: size the phone chalk from the slate's real width, as the host does, and clip with a safe inner padding.
2. **Nothing advances a game without the host.** The only timer is the town vote alarm (room.ts, setAlarm for townEndsAt). Rounds move only when the host clicks. If the host's tab closes or the host steps away, every phone waits forever with no message. Fix: show the players a "waiting for the host" line when the host socket is gone, and let the host reconnect into the same state (the host key already allows it).
3. **The use-item button shows a dash.** On the phone the fourth button reads "—" when you hold nothing, and the jump button is an arrow glyph. Players cannot tell what either does. Fix: icon plus a one-word label under each button, and hide use-item until it can do something.
4. **The lobby roster collides with the avatars.** On the host lobby the name and "ready" labels sit under the avatar picture and are partly covered, so "Dee" and "Ready" read as "Dee" and "eady". Fix: place the label beside or below the avatar with its own padding.
5. **The lobby chalk is small for a shared screen.** On the host the kicker, the settings box and the roster are all under 20 px at a 1226 wide window while about half the slate is empty. The take screen is the right size. Fix: scale the lobby block up to fill the slate the way the take does.
6. **Host town overlaps.** The Map button sits over the Gossip Cafe sign, and the host controls panel covers the right edge of the town including part of the Toastie Hall statue. The frame camera does keep toasts in view, so the cost is cosmetic. Fix: inset the camera by the panel's width on a wide screen.
7. **Vote bar labels are low contrast.** The word "Agree" in dark text over green hatching is readable but weak on a projector. Fix: a chalk-white label with a dark text shadow.
8. **Toasts are small in the room.** A toast is about 52 px tall on a 1920 stage, against counters about 300 px tall. They read fine when two people are on screen and will be hard to tell apart at thirty. This is an art and scale decision, not a bug.

## What worked

- The whole loop ran end to end with three bots and no errors: join, start, take, voting, 3 of 3 voted, result with the bravery bonus, scores in the result line.
- The host board is now the focus of the room, the chalk text on take and voting is large and legible, the window sits on the side wall, and the oven fire, steam and smoke are visible and animated.
- The full screen board, the Map button and the frame camera worked.
- The server now checks platform heights; 250 unit tests pass.

## Not verified

Rounds two to five and the final scores screen; Split Decision; the seasonal themes; any real phone; sound (there is none); touch control feel; a room of thirty or more in the browser; the benchmark; the screen tour; both e2e runs.

## Next

Fix findings 1 to 4 first. They are small, and the first one is seen by every player every round.

## Follow-up: findings 5 to 7

Fixed in code, not yet seen live. The machine's load average was above 150 and the browser pane timed out, so the lobby, the town and the vote bars were not re-screenshotted after these changes.

- Finding 5: on the host the lobby roster, settings, labels and eyebrow are larger, and the avatars scale up.
- Finding 6: the Map button moved to the top right under the clock, and the frame camera now keeps clear of the host controls panel on a wide screen (tested in camera.test.ts).
- Finding 7: the vote labels are white with a dark halo, and the hatching is lighter behind them.
