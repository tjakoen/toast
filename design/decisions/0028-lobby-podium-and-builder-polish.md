---
id: 0028
status: accepted
---
# Lobby, podium and builder polish

## Context
An eyeball pass over the live screens and the full screenshot tour found five rough edges around
the core game loop: the first phone join card was clipped off the top and bottom of short phones,
the host control tray pushed its last game button under the scroll edge on a standard laptop, the
podium existed on the server but `.in-town` hid the phone stage while it was open, the seat mascot
wore a blue beanie baked into its base sprite and skipped Valentine and Easter accessories, and
the toast builder's "Looks good" button had no handler.

## Decision
- Let the customizing join card own its scrolling (`calc(100dvh - 32px)`) and stop the in-town
  `#joins` cap from constraining the full-screen modal backdrop.
- Compact the host tray: single-row horizontally scrollable seat chips, a two-column action grid
  for the four game buttons, tighter padding, and a clear disabled style. The vote button is also
  disabled while nobody is in town.
- On phones, treat an open session podium as a stage of its own (`podium` in the town fragment
  parse) instead of keeping the town over it; the host keeps the podium in the side tray.
- Seat mascots use the plain butter toast base and show Santa, witch, heart headband or bunny ears
  by theme, with per-accessory sizing.
- Clamp the phone camera intro progress at zero so a frame timestamp before `camera.intro` cannot
  briefly invert the fit zoom.
- Make the toast builder load the saved avatar, save changes to `toast:avatar`, and send the
  player on to the join page when they press "Looks good".
- Refresh the hub copy to list all three playable games, link the source repository and stop
  saying games are still being built.

## Consequences
The first join fits any phone viewport, every host game button fits at 1440x810 and 1280x720,
phone players see the session podium, seasonal seat icons match the town, the camera opens on
the town without a bad first frame, and the builder feeds the same saved avatar into the phone.
