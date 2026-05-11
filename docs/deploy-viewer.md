# Deploy the viewer

End-to-end recipe to drop the Emanations Here Viewer into your Home Assistant install + display it on a wall.

## Prerequisites

- Home Assistant 2024.6+
- Per-person `committed_room` sensors (see [`alfiedennen/presence-paradigm`](https://github.com/alfiedennen/presence-paradigm) for the reference implementation)
- A painting set in `rooms/` (the bundled 3 demos work for verification; for production, generate your own per `docs/generate.md`)
- A way to display HA pages (a wall-mounted tablet, a Pi + monitor, a kiosk on an old laptop)

## Step 1 — copy files into HA

```sh
# Create the directory in HA's www/ (served at /local/...)
ssh root@homeassistant.local "mkdir -p /config/www/emanations/rooms"

# Copy the viewer
scp viewer/index.html viewer/stage.js root@homeassistant.local:/config/www/emanations/

# Copy the bundled demos (or your own generated set)
scp rooms/*.png root@homeassistant.local:/config/www/emanations/rooms/

# Copy the config template, then edit it for your entity names
scp viewer/viewer-config.example.js \
    root@homeassistant.local:/config/www/emanations/viewer-config.js
ssh root@homeassistant.local "${EDITOR:-nano} /config/www/emanations/viewer-config.js"
```

## Step 2 — verify HA can see it

In a browser, open `http://homeassistant.local:8123/local/emanations/`.

You should see a paint-on-paint loading screen briefly, then either:
- Both demo paintings side-by-side (if both inhabitants are home in different rooms)
- A single painting full-screen (if both home in the same room, or one home one away)

If you see nothing / black screen:
- Check the browser console (`F12` → Console). Most failures show up there
- Verify `viewer-config.js` matches your actual HA entity names
- Verify the painting filenames match the room slugs in stage.js's `ROOM_TO_SLUG` map

## Step 3 — verify state subscription

Open the browser console with the viewer page loaded. You should see a log line within a few seconds:

```
[stage] primed: { personARoom: 'Library', personBRoom: 'Kitchen', personAHome: true, personBHome: true, ... }
```

This means the WebSocket connected, authenticated, and got the initial state for all four subscribed entities.

If you see `auth_invalid` or no `primed` line:
- The HA WebSocket auth resolution failed. The viewer tries three paths in order: `parent.hassConnection` (works when iframed inside an HA dashboard), `localStorage.hassTokens` (works in the standalone case where the user has logged into HA in the same browser), `HA_TOKEN_BAKED` (not applicable for this repo's distribution model)
- For the standalone deployment (visiting `/local/emanations/` directly), make sure you've logged into HA in the same browser session first

## Step 4 — embed in a Lovelace dashboard

For a wall-tablet kiosk, embed the viewer as a Lovelace iframe card:

```yaml
type: iframe
url: /local/emanations/
aspect_ratio: 16:9
```

The viewer adapts to landscape (side-by-side) and portrait (stacked) automatically.

## Step 5 — wall mount + kiosk

For the actual wall display:

- Hardware: a tablet / cheap Android phone / Raspberry Pi + small HDMI monitor. We use a Fire HD 10 in the original deployment + a Pixel 6 in the office
- Software: Fully Kiosk Browser (Android) is the standard choice; it locks the device to one URL with no chrome, full-screen
- For OLED phones specifically, also drop in [`alfiedennen/wall-display-kit`](https://github.com/alfiedennen/wall-display-kit) — pixel-shift drift, brightness curve, render-pause overnight, charge-cycling. Keeps the wall device alive longer

## Step 6 — refine

Watch the viewer for a day. Tune as needed:

- **Crossfade too fast / too slow**: edit the `transition: opacity 800ms ease` line in stage.js's `STAGE_CSS` constant
- **Pane resize too snappy**: edit the `cubic-bezier(0.4, 0, 0.2, 1)` ease curve
- **Away chip showing wrong text**: check the entity ID + last_changed timestamps in HA's developer tools
- **Wrong painting for a room**: verify the `ROOM_TO_SLUG` map handles the room name your `committed_room` sensor reports (case-sensitive!)

## Common gotchas

| Symptom | Cause | Fix |
|---|---|---|
| Black screen, no errors | `viewer-config.js` not loaded | Check `<script src="viewer-config.js">` order in index.html — must come before stage.js |
| Black screen, `auth_invalid` in console | Token resolution failed | See Step 3 above |
| Painting briefly flashes wrong room before settling | The viewer renders on every state event; if your committed_room sensor is jumpy, the viewer flashes | Tune the committed_room sensor's debounce (see presence-paradigm's hallway-transit suppression) |
| One pane shows old painting after deploy | Browser cached | Bump `CACHE_BUST` in stage.js, redeploy stage.js, force-reload (Ctrl+Shift+R) |
| Office shows the wrong inhabitant | Office is special-cased to render `office.png` only | This is by design (see ../rooms/README.md). Edit `OFFICE_FALLBACK` logic in stage.js if you want office multi-person variants |
| Cormorant Garamond doesn't load on offline display | Google Fonts blocked / no internet | Comment out the `<link>` in index.html — it falls back to Georgia |

## See also

- `generate.md` — generating your own painting set
- `tune.md` — visual tuning
- `known-limits.md` — what this stack can't do
