# Whole-app eyeball polish, 2026-12-22

## Findings fixed

- **First phone join card clipped:** the in-town `#joins` rule capped the modal backdrop at 82vh and
  clipped the join form top and bottom on a 390x844 phone. The customizing modal backdrop now
  covers the viewport and the card owns its scroll (`calc(100dvh - 32px)`). Measured after the fix:
  card top 31, bottom 770, Join button 704-750 inside an 844px viewport. The same fix applies to
  the "Your toast" editor.
- **Host tray overflow and false-enabled buttons:** the last game button was clipped under the
  tray scroll edge at 1440x810 and 1366x768, and disabled start buttons still looked bright.
  The tray now uses a two-column action grid, single-row horizontally scrollable seat chips,
  tighter spacing and a muted disabled style; the Start the vote button is disabled while nobody
  is in town. All four game buttons fit at 1440x810, 1366x768 and 1280x720.
- **Phone podium hidden:** the server sent the session podium to phones, but the town overlay hid
  the phone stage while `in-town` was set. The town state now carries the podium flag and phones
  treat the podium as a stage of its own while hosts keep the tray presentation.
  `tools/e2e-town.ts` now opens the podium and checks the phone stage is visible.
- **Seasonal player hats hidden:** a leftover CSS rule from the old painted seasonal-hat pass hid
  every dynamic `.hat` image on Christmas and Halloween, so players lost their Santa and witch
  hats. Live player hats now carry `live-hat`, the rule only hides ambient normal hats, and ambient
  townsfolk also receive Valentine headbands and Easter bunny ears. Seat mascots now use the plain
  butter toast base and wear all four seasonal accessories instead of a baked-in blue beanie.
- **Dead toast-builder button:** "Looks good" on the avatar builder had no handler. The builder
  now loads an existing saved avatar, saves the selection to `toast:avatar` and continues to the
  phone join page. The hub now lists all three playable games, mentions seasonal themes, links the
  GitHub source and no longer says games are being built.
- **Camera intro first-frame zoom:** clamped the phone camera intro progress at zero so a frame
  timestamp just before `camera.intro` cannot briefly invert the fit zoom.
- **Integration race:** the real-socket Library test sent two jumps and the host skip across
  different sockets without waiting for both jumps to land, so it could skip before anyone stood
  in the circle. It now waits for the host to see the Library lead at 2 of 2 first.
- **Decision record:** `design/decisions/0028-lobby-podium-and-builder-polish.md`.

## Verification

- `bun run check`: clean
- `bun run test`:

```
 355 pass
 0 fail
 2502881 expect() calls
Ran 355 tests across 10 files. [4.90s]
```

- `bun run test:integration`:

```
 15 pass
 0 fail
 34 expect() calls
Ran 15 tests across 1 file. [9.36s]
```

- `bun run screens`: `44 screens, 0 findings` (gallery refreshed at
  `artifacts/runs/2026-12-22-status/gallery.html`)
- `bun run a11y`: `Accessibility audit passed.` (10 screens)
- `bun run e2e:town`: passed, including "the phone shows the session podium while the host
  presents it" and no page errors
- `bun run e2e:counter`, `e2e:game`, `e2e:trivia`, `e2e:estimate`: all passed
- `bun run playtest`: passed in 43 s (rooms of 8/30/60, 0 drops)
- Playwright layout checks: phone join card 31-770 in an 844px viewport; host tray zero overflow
  at 1440x810, 1366x768 and 1280x720; My toast modal 17-812; phone podium visible; seat icons
  changed to butter toast with seasonal hats. Screenshots in
  `artifacts/runs/2026-12-22-whole-app-polish/`.

## Not done

- `bun run art:check` is still unavailable because this Mac's Python lacks NumPy; no
  `asset-check.py` changes were made.
- `bun run playtest:crowd` (150 players) was not rerun; no game rules or protocol changed.
