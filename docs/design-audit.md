# Design audit

Where the TOAST design stands and what to fix, from the audit whiteboard (Dec 2026). The live
board is on Claude; this page is its durable copy.

## What holds up

- Every text color clears 4.5:1 on its background.
- One type family (Redaction) and one plaque shape across every screen.
- The bread theme carries from avatars to the town map.
- Phones keep the main action in the thumb zone.

## The direction

Every screen now uses the storybook look: a wooden signboard with gold trim, a grass frame with
bunting, and the painted town. The plaque is the interface. Roof colors become the game palette,
so each game keeps its building's color on every screen.

## Fix first (high impact, low effort)

| Issue | Fix |
|---|---|
| Host text too small on a screen share | 20px minimum on host screens |
| Empty middle on Trivia, Stack Trace, Commit and Hot Takes hosts | Scale the hero up |
| Trivia answers are color-only on phones | Add A to D and shapes |
| Jam means four things | Name semantic tokens per meaning |
| Two primary buttons | One button component, one size |
| Timer is plain text | A shrinking ring |

## Bigger bets

- Themes stop at the lobby: game screens hardcode colors. Move every screen onto tokens.
- Two avatar styles: initials circles still appear in votes and results. Use the bread avatar.
- No shared components: Vote bar, Timer, Player chip and Room code belong in the GRAIN catalog.
- Missing states: waiting for others, reconnecting, host left, empty room.
- Motion tokens: name the bounce and the fade so every screen moves the same way.

## Status (23 Dec 2026)

The Fix first list is implemented: host text scales with the board, hero blocks fill the host
boards, Trivia answers carry A to D letters, jam has named semantic tokens, the bakery button
component is shared, and the timer is a shrinking ring around the live phase badge.

Still open from the bigger bets:

- The town Settings plaque now holds Appearance and Sound (M9 item done); the landing and avatar pages keep their own Appearance control.
- Upstream the vote bar, timer, player chip and room code into shared GRAIN components.
- Name the bounce and fade motion tokens and use them across screens.
- Check the remaining waiting/reconnecting edge states visually across every screen; host-away
  and host-election logic are tested, but those dialogs are not part of the screenshot tour.
