# Known limits

The piece is locked at v1; the boundaries below are deliberate. PRs that work *within* them are welcome.

## Generation

- **OpenAI gpt-image-2 only** — the script's `images.edit` call shape is calibrated against gpt-image-2. Other providers (Stability AI, Replicate, Midjourney) have different APIs; you'd need to adapt the call. The PROMPT-engineering carries across though
- **OpenAI's image-edit endpoint requires reference photos** — there's no "from scratch" mode in the script. Without `refs/<room>.png`, the model invents architectural details. Without `refs/person_a.png` (and `_b` for two-person variants), the model invents people
- **Per-image cost** — typical $0.10-0.15 at `quality="high"`. Iteration costs add up; don't over-iterate on a painting unless it's genuinely worth it
- **Generation latency** — ~30 seconds per painting. Parallel workers (default 4) speed the full run; total time for 17 paintings ≈ 5-10 minutes
- **Style consistency across the set** — the model can drift slightly between paintings even with identical style instructions. Differences in light direction, palette saturation, line weight are normal. For maximum consistency, generate the whole set in one batch and accept the variance

## Style + aesthetic

- **The default style is opinionated** — Hopper × Monument Valley × axonometric × Cormorant Garamond chip typography. Works because it's been tuned across the haroldathome reference deployment. Other styles work but require generation + viewer co-tuning
- **Faces are abstracted, not photorealistic** — by design. The axonometric idiom keeps figures readable as "a person with this hair and these glasses" rather than as portrait. If you want photorealism, this is the wrong stack (use a photo-realistic generator + a photo-album viewer instead)
- **Pet rendering is unreliable** — gpt-image-2 frequently mis-classifies dog breeds (a saluki becomes a labrador, a whippet becomes a terrier). The reference deployment's pet section was painstakingly anchored via specific breed descriptions in the dogs addendum + a reference photo. Same applies if you want pets in your paintings — invest in the prompt

## Viewer

- **2-person max in the default UI** — the split-screen + together / apart / one-home logic is hard-coded for two. A 3-person variant would need a different UI (3-up grid? cycling display?). Out of scope for v1
- **No pets in the UI** — the viewer doesn't model pet presence. If your dog walks into the kitchen, the painting doesn't change (the room's painting might already have a dog in it from the generation, but it's a static painting; not animated)
- **Office is single-image** — by design (see `../rooms/README.md`). Easy to override by editing `OFFICE_FALLBACK` in stage.js
- **Browser-based — needs a renderer** — you need a wall display capable of running a web browser with WebSocket support. Not a full smart-display; a Fire HD 10 or older Android tablet works
- **Requires HA WebSocket** — the viewer subscribes via the standard HA WebSocket API. If your HA install is unreachable from the wall display, the viewer can't drive
- **No offline fallback** — if the WebSocket disconnects, the last-rendered painting stays on screen; the viewer attempts reconnection every 4s. No "we're offline" indicator

## Presence dependency

- **The committed_room sensors must come from somewhere** — the viewer only consumes them. The reference deployment uses [`alfiedennen/presence-paradigm`](https://github.com/alfiedennen/presence-paradigm). Your install needs an equivalent
- **Per-person granularity** — you need a stable `sensor.<person>_committed_room` per inhabitant. Aggregate "someone is in the kitchen" sensors don't work for the multi-person split-screen UI

## Privacy

- **Reference photos go to OpenAI** — for generation only, not retained per current API policy. Verify before relying on this
- **Generated paintings depict you** — abstracted but recognisable. The 3 bundled demos in this repo depict the haroldathome household specifically; we ship them with explicit consent. Your generated paintings depict YOUR household — same consent question applies if you ever publish them
- **Wall display is visible to anyone in the room** — by design. The painting changes are public-by-room. Don't put this in a room where you don't want guests to know who's home

## What's NOT in this repo

- **Reference photos** — gitignored; you supply your own
- **The other 14 paintings from the haroldathome set** — depict household members in private contexts, stay private to the household
- **The `Nearness` viewer (`room.js`)** — different piece. Live-RSSI position viewer, lives at the same source path but conceptually separate. Out of scope for emanations
- **A Lovelace card wrapper** — the viewer is plain HTML/JS; if you want it as a Lovelace card, wrap it in an iframe card or build a custom HACS card around it
- **Multi-language UI** — chip + label text is English ("Person A · Library", "Person B away since 14:32"). Easy to localise via the labels in viewer-config.js

## Tested against

- Home Assistant 2024.6 → 2026.5
- Chrome / Edge on Windows + Android
- Safari on iOS + macOS
- Fully Kiosk Browser on Fire HD 10 (the original wall-tablet target)
- Cast to Nest Hub Max via the haroldathome cast scripts (works, with the caveat that Cast doesn't have `parent.hassConnection` so the HA_TOKEN_BAKED path is used)
