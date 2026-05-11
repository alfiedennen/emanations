# viewer/

The Emanations Here Viewer — front-end painting renderer that swaps based on (committed_room, who's home) state.

## Files

| File | Purpose |
|---|---|
| `stage.js` | The renderer — subscribes to HA WebSocket, computes the (together / apart / one-home) viewport state, swaps the painting accordingly with crossfade transitions |
| `index.html` | Minimal host page that loads the renderer |
| `viewer-config.example.js` | Template for the per-deployment config (entity IDs, person labels). Copy to `viewer-config.js` (gitignored) and fill in |

## Drop-in

This bundle is designed to live in your Home Assistant install at `/config/www/emanations/`:

```sh
ssh root@homeassistant.local "mkdir -p /config/www/emanations"
scp viewer/index.html viewer/stage.js root@homeassistant.local:/config/www/emanations/
scp viewer/viewer-config.example.js root@homeassistant.local:/config/www/emanations/viewer-config.js
ssh root@homeassistant.local "${EDITOR:-nano} /config/www/emanations/viewer-config.js"
scp ../rooms/* root@homeassistant.local:/config/www/emanations/rooms/
```

Then visit `http://homeassistant.local:8123/local/emanations/`.

For a wall-mounted display use case, embed in a Lovelace iframe card or a dedicated kiosk-mode dashboard pointing at that URL.

## What it does

The renderer subscribes to four HA entities and computes a viewport state from them:

| Entity | What |
|---|---|
| `sensor.<person_a>_committed_room` | Which room is Person A in? |
| `sensor.<person_b>_committed_room` | Which room is Person B in? |
| `person.<person_a>` | Is Person A home? |
| `person.<person_b>` | Is Person B home? |

Three viewport states emerge:

- **together(room)** — both home, same room → full-screen `<room>-both.png`
- **apart(A, E)** — both home, different rooms → split-screen with `<A>.png` left and `<B>-person-b.png` right (landscape) or top/bottom (portrait)
- **one-home(who, room)** — one home, one away → full-screen of the home person's painting + a corner chip showing "Person B away since 14:32"

Office is special: always renders `office.png` regardless of state (single-person rooms convention — see `../rooms/README.md`).

## What you must have already

The committed_room sensors come from somewhere. The reference deployment uses [`alfiedennen/presence-paradigm`](https://github.com/alfiedennen/presence-paradigm) — IRK + radar fusion. Other paths to a stable per-person room sensor work fine too — anything that updates `sensor.<person>_committed_room` to one of the room labels in the `ROOM_TO_SLUG` map.

If you're starting from scratch, install presence-paradigm first; that gives you the inputs this viewer consumes.

## Required dependencies

- Home Assistant 2024.6+ — for the WebSocket API and `template:` sensor pattern
- Modern browser with WebSocket + Fetch — every modern browser, no polyfills needed
- The painting set in `../rooms/` (or the bundled demos to verify everything wires)

## Tested against

- Chrome / Edge on Windows + Android
- Safari on iOS + macOS
- Fully Kiosk Browser on Fire HD 10 (the original wall-tablet target)
- Fire OS WebView (slower but works)

## CSS / typography

The CSS is injected by `stage.js` (`STAGE_CSS` constant). Inline so the bundle is self-contained — no external stylesheet needed. Loads Cormorant Garamond from Google Fonts for the chip + label typography (~10 KB); comment out the `<link>` in `index.html` to go fully offline.

For a different aesthetic, edit the CSS in stage.js. Major design tokens:

| Token | What |
|---|---|
| `#0a0b0d` background | Warm off-black — change to your editorial background |
| `rgba(217, 167, 88, 0.88)` | Warm amber accent — for the away-corner chip text |
| `'Cormorant Garamond'` | The serif used for chips + labels — swap for any font |
| `cubic-bezier(0.4, 0, 0.2, 1)` | The transition easing for pane resize |

## See also

- `../generate/README.md` — generating your own painting set
- `../docs/why-this.md` — the philosophical lineage
- `../docs/deploy-viewer.md` — the deployment recipe
